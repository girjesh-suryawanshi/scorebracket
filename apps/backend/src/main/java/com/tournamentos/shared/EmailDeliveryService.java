package com.tournamentos.shared;

import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Properties;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Outbound transactional email sender supporting Gmail App Password, Brevo/Resend SMTP, and Mailpit.
 */
@Service
public class EmailDeliveryService {

    private static final Logger log = LoggerFactory.getLogger(EmailDeliveryService.class);
    private static final ExecutorService MAIL_EXECUTOR = Executors.newVirtualThreadPerTaskExecutor();

    private final String smtpHost;
    private final int smtpPort;
    private final String smtpUsername;
    private final String smtpPassword;
    private final String fromAddress;
    private final String publicBaseUrl;

    public EmailDeliveryService(
            @Value("${tournamentos.mail.host:}") String smtpHost,
            @Value("${tournamentos.mail.port:587}") int smtpPort,
            @Value("${tournamentos.mail.username:}") String smtpUsername,
            @Value("${tournamentos.mail.password:}") String smtpPassword,
            @Value("${tournamentos.mail.from:noreply@scorebracket.com}") String fromAddress,
            @Value("${tournamentos.mail.public-base-url:http://localhost:4201}") String publicBaseUrl
    ) {
        this.smtpHost = smtpHost != null ? smtpHost.trim() : "";
        this.smtpPort = smtpPort;
        this.smtpUsername = smtpUsername != null ? smtpUsername.trim() : "";
        this.smtpPassword = smtpPassword != null ? smtpPassword.trim() : "";
        this.fromAddress = fromAddress != null && !fromAddress.isBlank() ? fromAddress.trim() : "noreply@scorebracket.com";
        this.publicBaseUrl = stripTrailingSlash(publicBaseUrl);
    }

    public boolean isSmtpConfigured() {
        return !smtpHost.isBlank();
    }

    public boolean sendVerificationEmail(String toEmail, String recipientName, String organizationName, String rawToken) {
        if (!isSmtpConfigured()) {
            return false;
        }
        String link = publicBaseUrl + "/auth/verify-email?token=" + URLEncoder.encode(rawToken, StandardCharsets.UTF_8);
        String safeName = HtmlUtils.htmlEscape(recipientName != null && !recipientName.isBlank() ? recipientName : "Organizer");
        String safeOrg = HtmlUtils.htmlEscape(organizationName != null && !organizationName.isBlank() ? organizationName : "ScoreBracket");
        String safeToken = HtmlUtils.htmlEscape(rawToken);
        String subject = "Verify your ScoreBracket work email — " + (organizationName != null ? organizationName : "Organization");
        String html = """
                <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#F5F7FA;color:#172033;">
                  <div style="background:#FFFFFF;border-radius:14px;padding:28px;border:1px solid #E2E8F0;">
                    <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#2563EB;">ScoreBracket Badminton</p>
                    <h1 style="margin:0 0 12px;font-size:22px;color:#14243A;">Verify Your Work Email</h1>
                    <p style="margin:0 0 16px;font-size:14px;line-height:1.55;color:#334155;">
                      Hi %s, welcome to <strong>%s</strong> on ScoreBracket. Click below to verify your email address and unlock outbound invitations and billing notices.
                    </p>
                    <p style="margin:24px 0;">
                      <a href="%s" style="display:inline-block;background:#2563EB;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:10px;">
                        Verify Email Address
                      </a>
                    </p>
                    <p style="margin:0 0 8px;font-size:12px;color:#64748B;">Or paste this verification token on the Verify Email page:</p>
                    <p style="margin:0;padding:10px 12px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:8px;font-family:monospace;font-size:12px;word-break:break-all;color:#14243A;">%s</p>
                  </div>
                </div>
                """.formatted(safeName, safeOrg, link, safeToken);
        return sendHtmlEmail(toEmail, subject, html);
    }

    public boolean sendPasswordResetEmail(String toEmail, String recipientName, String rawToken) {
        if (!isSmtpConfigured()) {
            return false;
        }
        String link = publicBaseUrl + "/auth/reset-password?token=" + URLEncoder.encode(rawToken, StandardCharsets.UTF_8);
        String safeName = HtmlUtils.htmlEscape(recipientName != null && !recipientName.isBlank() ? recipientName : "User");
        String safeToken = HtmlUtils.htmlEscape(rawToken);
        String subject = "Reset your ScoreBracket password";
        String html = """
                <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#F5F7FA;color:#172033;">
                  <div style="background:#FFFFFF;border-radius:14px;padding:28px;border:1px solid #E2E8F0;">
                    <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#2563EB;">ScoreBracket Security</p>
                    <h1 style="margin:0 0 12px;font-size:22px;color:#14243A;">Password Reset Request</h1>
                    <p style="margin:0 0 16px;font-size:14px;line-height:1.55;color:#334155;">
                      Hi %s, click below to choose a new password. This link expires in 30 minutes and can be used once.
                    </p>
                    <p style="margin:24px 0;">
                      <a href="%s" style="display:inline-block;background:#14243A;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:10px;">
                        Reset Password
                      </a>
                    </p>
                    <p style="margin:0 0 8px;font-size:12px;color:#64748B;">Or paste this token on the Reset Password page:</p>
                    <p style="margin:0;padding:10px 12px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:8px;font-family:monospace;font-size:12px;word-break:break-all;color:#14243A;">%s</p>
                  </div>
                </div>
                """.formatted(safeName, link, safeToken);
        return sendHtmlEmail(toEmail, subject, html);
    }

    public boolean sendPlayerPortalOtpEmail(String toEmail, String playerName, String otpCode) {
        if (!isSmtpConfigured()) {
            return false;
        }
        String link = publicBaseUrl + "/player/portal";
        String safeName = HtmlUtils.htmlEscape(playerName != null && !playerName.isBlank() ? playerName : "Player");
        String safeOtp = HtmlUtils.htmlEscape(otpCode);
        String subject = "Your ScoreBracket Player Portal OTP: " + otpCode;
        String html = """
                <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#F5F7FA;color:#172033;">
                  <div style="background:#FFFFFF;border-radius:14px;padding:28px;border:1px solid #E2E8F0;">
                    <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#14B8A6;">ScoreBracket Player Hub</p>
                    <h1 style="margin:0 0 12px;font-size:22px;color:#14243A;">Verify Your Player Account</h1>
                    <p style="margin:0 0 16px;font-size:14px;line-height:1.55;color:#334155;">
                      Hi %s, use the 6-digit code below to access your ScoreBracket Player Hub to edit your registration details, view match history, and download certificates. This code expires in 10 minutes.
                    </p>
                    <div style="margin:20px 0;padding:16px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:10px;text-align:center;">
                      <span style="font-family:monospace;font-size:28px;font-weight:800;letter-spacing:6px;color:#14243A;">%s</span>
                    </div>
                    <p style="margin:0;">
                      <a href="%s" style="display:inline-block;background:#2563EB;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:13px;padding:10px 18px;border-radius:8px;">
                        Open Player Portal
                      </a>
                    </p>
                  </div>
                </div>
                """.formatted(safeName, safeOtp, link);
        return sendHtmlEmail(toEmail, subject, html);
    }

    public boolean sendPlayerRegistrationConfirmationEmail(
            String toEmail,
            String playerName,
            String tournamentName,
            String registrationCodesSummary
    ) {
        if (!isSmtpConfigured()) {
            return false;
        }
        String link = publicBaseUrl + "/player/portal";
        String safeName = HtmlUtils.htmlEscape(playerName != null && !playerName.isBlank() ? playerName : "Player");
        String safeTournament = HtmlUtils.htmlEscape(tournamentName != null ? tournamentName : "Badminton Tournament");
        String safeCodes = HtmlUtils.htmlEscape(registrationCodesSummary != null ? registrationCodesSummary : "");
        String subject = "Registration Confirmed — " + (tournamentName != null ? tournamentName : "ScoreBracket");
        String html = """
                <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#F5F7FA;color:#172033;">
                  <div style="background:#FFFFFF;border-radius:14px;padding:28px;border:1px solid #E2E8F0;">
                    <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#16A34A;">Registration Confirmed</p>
                    <h1 style="margin:0 0 12px;font-size:20px;color:#14243A;">%s</h1>
                    <p style="margin:0 0 14px;font-size:14px;line-height:1.55;color:#334155;">
                      Hi %s, your tournament registration is recorded. You can sign in to the Player Hub using your email anytime to view your pass, edit details before the organizer deadline, check match schedules, and download certificates.
                    </p>
                    <p style="margin:0 0 18px;padding:10px 12px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:8px;font-family:monospace;font-size:12px;color:#14243A;">%s</p>
                    <a href="%s" style="display:inline-block;background:#2563EB;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:13px;padding:10px 20px;border-radius:8px;">
                      Open Player Self-Service Hub
                    </a>
                  </div>
                </div>
                """.formatted(safeTournament, safeName, safeCodes, link);
        return sendHtmlEmail(toEmail, subject, html);
    }

    boolean sendHtmlEmail(String toEmail, String subject, String htmlBody) {
        if (!isSmtpConfigured() || toEmail == null || toEmail.isBlank()) {
            return false;
        }
        String cleanRecipient = toEmail.trim();
        MAIL_EXECUTOR.execute(() -> {
            try {
                JavaMailSenderImpl sender = buildMailSender();
                MimeMessage message = sender.createMimeMessage();
                MimeMessageHelper helper = new MimeMessageHelper(message, StandardCharsets.UTF_8.name());
                helper.setFrom(resolveEffectiveFromAddress());
                helper.setTo(cleanRecipient);
                helper.setSubject(subject);
                helper.setText(htmlBody, true);
                sender.send(message);
                log.info("Sent email subject='{}' to={}", subject, cleanRecipient);
            } catch (Exception ex) {
                log.warn("Failed to send email subject='{}' to={}: {}", subject, cleanRecipient, ex.getMessage());
            }
        });
        return true;
    }

    private JavaMailSenderImpl buildMailSender() {
        JavaMailSenderImpl sender = new JavaMailSenderImpl();
        sender.setHost(smtpHost);
        sender.setPort(smtpPort);
        sender.setDefaultEncoding(StandardCharsets.UTF_8.name());

        Properties props = sender.getJavaMailProperties();
        props.put("mail.transport.protocol", "smtp");
        props.put("mail.smtp.connectiontimeout", "5000");
        props.put("mail.smtp.timeout", "5000");
        props.put("mail.smtp.writetimeout", "5000");

        boolean hasCredentials = !smtpUsername.isBlank() && !smtpPassword.isBlank();
        props.put("mail.smtp.auth", Boolean.toString(hasCredentials));
        if (hasCredentials) {
            sender.setUsername(smtpUsername);
            sender.setPassword(smtpPassword);
            if (smtpPort == 465) {
                props.put("mail.smtp.ssl.enable", "true");
            } else {
                props.put("mail.smtp.starttls.enable", "true");
                props.put("mail.smtp.starttls.required", "true");
            }
        }
        return sender;
    }

    private String resolveEffectiveFromAddress() {
        if ("noreply@scorebracket.com".equalsIgnoreCase(fromAddress) && smtpUsername.contains("@")) {
            return smtpUsername;
        }
        return fromAddress;
    }

    private static String stripTrailingSlash(String raw) {
        if (raw == null || raw.isBlank()) return "http://localhost:4201";
        String trimmed = raw.trim();
        return trimmed.endsWith("/") ? trimmed.substring(0, trimmed.length() - 1) : trimmed;
    }
}
