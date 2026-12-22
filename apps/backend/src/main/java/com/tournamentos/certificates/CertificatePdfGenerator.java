package com.tournamentos.certificates;

import com.tournamentos.shared.QrCodeUtil;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Locale;

/**
 * Generates high-resolution A4 (Landscape or Portrait) PDF certificates via Apache PDFBox 3.x
 * with type-distinct layouts (WINNER / RUNNER_UP / PARTICIPATION), logos, player photos, placeholders, and ZXing QR verification.
 */
public final class CertificatePdfGenerator {

    private CertificatePdfGenerator() {}

    public record CertificatePdfSpec(
            String templateType,
            String presetKey,
            String orientation,
            String backgroundStyle,
            String fontFamily,
            String fontSizeScale,
            String textAlignment,
            String titleText,
            String subtitleText,
            String tournamentName,
            String organizationName,
            String recipientName,
            String awardTitle,
            String categoryName,
            String tournamentDateText,
            String venueText,
            String issueDateText,
            String verificationCode,
            String verifyUrl,
            String primaryHex,
            String accentHex,
            String directorLabel,
            String directorDesignation,
            String refereeLabel,
            String refereeDesignation,
            boolean includeQr,
            boolean includePlayerPhoto,
            byte[] orgLogoBytes,
            byte[] tournamentLogoBytes,
            byte[] playerPhotoBytes
    ) {}

    public static byte[] generatePdf(
            String titleText,
            String subtitleText,
            String tournamentName,
            String recipientName,
            String awardTitle,
            String categoryName,
            String verificationCode,
            String verifyUrl,
            String primaryHex,
            String accentHex,
            String directorLabel,
            String refereeLabel,
            boolean includeQr
    ) {
        return generatePdf(new CertificatePdfSpec(
                "WINNER", "PREMIUM_GOLD", "LANDSCAPE", "ROYAL_BORDER", "HELVETICA", "MEDIUM", "CENTER",
                titleText, subtitleText, tournamentName, "MatchArena Organizer",
                recipientName, awardTitle, categoryName, "", "", "",
                verificationCode, verifyUrl, primaryHex, accentHex,
                directorLabel, "Organizer", refereeLabel, "Technical Official",
                includeQr, false, null, null, null
        ));
    }

    public static byte[] generatePdf(CertificatePdfSpec spec) {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            boolean portrait = "PORTRAIT".equalsIgnoreCase(spec.orientation());
            PDRectangle pageRect = portrait
                    ? PDRectangle.A4
                    : new PDRectangle(PDRectangle.A4.getHeight(), PDRectangle.A4.getWidth());
            PDPage page = new PDPage(pageRect);
            doc.addPage(page);

            Color primary = parseHex(spec.primaryHex(), new Color(20, 36, 58));
            Color accent = parseHex(spec.accentHex(), new Color(217, 119, 6));
            String cType = spec.templateType() != null ? spec.templateType().toUpperCase(Locale.ROOT) : "WINNER";
            String align = spec.textAlignment() != null ? spec.textAlignment().toUpperCase(Locale.ROOT) : "CENTER";
            float scale = "LARGE".equalsIgnoreCase(spec.fontSizeScale()) ? 1.12f
                    : "SMALL".equalsIgnoreCase(spec.fontSizeScale()) ? 0.90f : 1.0f;

            PDType1Font bold = selectFont(spec.fontFamily(), true);
            PDType1Font regular = selectFont(spec.fontFamily(), false);

            String resolvedTitle = resolvePlaceholders(spec.titleText(), spec);
            String resolvedSub = resolvePlaceholders(spec.subtitleText(), spec);

            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                float w = pageRect.getWidth();
                float h = pageRect.getHeight();

                // Background base
                cs.setNonStrokingColor(new Color(252, 253, 255));
                cs.addRect(0, 0, w, h);
                cs.fill();

                // Type-distinct layout motifs
                if ("RUNNER_UP".equals(cType)) {
                    drawRunnerUpMotif(cs, w, h, primary, accent);
                } else if ("PARTICIPATION".equals(cType)) {
                    drawParticipationMotif(cs, w, h, primary, accent);
                } else {
                    drawWinnerMotif(cs, w, h, primary, accent);
                }

                // Header logos (Org logo top-left, Tournament logo top-right)
                float logoY = h - 98;
                drawOptionalImage(doc, cs, spec.orgLogoBytes(), 54, logoY, 54, 54);
                drawOptionalImage(doc, cs, spec.tournamentLogoBytes(), w - 108, logoY, 54, 54);

                float contentLeft = "LEFT".equals(align) ? 62f : w / 2f;
                float contentRight = w - 62f;

                // Organization & Tournament header
                drawAligned(cs, bold, 11 * scale, primary, align, contentLeft, contentRight, h - 66,
                        sanitize(spec.organizationName()));
                drawAligned(cs, bold, 15 * scale, new Color(37, 99, 235), align, contentLeft, contentRight, h - 88,
                        sanitize(spec.tournamentName()));

                // Award Ribbon Pill
                String typeBadge = "RUNNER_UP".equals(cType) ? "DISTINGUISHED RUNNER-UP"
                        : "PARTICIPATION".equals(cType) ? "OFFICIAL PARTICIPATION" : "CHAMPIONSHIP AWARD";
                drawAligned(cs, bold, 10 * scale, accent.darker(), align, contentLeft, contentRight, h - 122, typeBadge);

                // Title
                drawAligned(cs, bold, 28 * scale, new Color(23, 32, 51), align, contentLeft, contentRight, h - 156,
                        sanitize(resolvedTitle));

                // Subtitle (wrapped up to 2 lines cleanly)
                drawAligned(cs, regular, 12 * scale, new Color(100, 116, 139), align, contentLeft, contentRight, h - 184,
                        sanitize(resolvedSub));

                // Player Photo (placed gracefully on right/left without colliding with text)
                boolean hasPhoto = spec.includePlayerPhoto() && spec.playerPhotoBytes() != null && spec.playerPhotoBytes().length > 0;
                if (hasPhoto) {
                    float px = portrait ? (w / 2f - 40) : (w - 150);
                    float py = portrait ? (h - 295) : (h / 2f - 42);
                    cs.setStrokingColor(accent);
                    cs.setLineWidth(2.5f);
                    cs.addRect(px - 3, py - 3, 86, 86);
                    cs.stroke();
                    drawOptionalImage(doc, cs, spec.playerPhotoBytes(), px, py, 80, 80);
                }

                float recipientY = portrait && hasPhoto ? h - 332 : h - 246;
                drawAligned(cs, bold, 30 * scale, primary, align, contentLeft, contentRight, recipientY,
                        sanitize(spec.recipientName()));

                drawAligned(cs, bold, 17 * scale, accent.darker(), align, contentLeft, contentRight, recipientY - 34,
                        sanitize(spec.awardTitle()));

                if (spec.categoryName() != null && !spec.categoryName().isBlank()) {
                    drawAligned(cs, regular, 13 * scale, new Color(51, 65, 85), align, contentLeft, contentRight, recipientY - 58,
                            "Category: " + sanitize(spec.categoryName()));
                }

                String metaLine = buildMetaLine(spec.venueText(), spec.tournamentDateText(), spec.issueDateText());
                if (!metaLine.isBlank()) {
                    drawAligned(cs, regular, 10 * scale, new Color(100, 116, 139), align, contentLeft, contentRight, recipientY - 80,
                            sanitize(metaLine));
                }

                // Signatures row
                float sigY = 104;
                cs.setStrokingColor(new Color(148, 163, 184));
                cs.setLineWidth(1);
                cs.moveTo(68, sigY);
                cs.lineTo(232, sigY);
                cs.stroke();
                drawCentered(cs, bold, 10.5f, new Color(23, 32, 51), 150, sigY - 16, sanitize(spec.directorLabel()));
                drawCentered(cs, regular, 9f, new Color(100, 116, 139), 150, sigY - 29, sanitize(spec.directorDesignation()));

                cs.moveTo(w - 232, sigY);
                cs.lineTo(w - 68, sigY);
                cs.stroke();
                drawCentered(cs, bold, 10.5f, new Color(23, 32, 51), w - 150, sigY - 16, sanitize(spec.refereeLabel()));
                drawCentered(cs, regular, 9f, new Color(100, 116, 139), w - 150, sigY - 29, sanitize(spec.refereeDesignation()));

                if (spec.includeQr()) {
                    byte[] qrPng = generateQrPng(spec.verifyUrl(), 160);
                    PDImageXObject qrImg = PDImageXObject.createFromByteArray(doc, qrPng, "qr");
                    cs.drawImage(qrImg, w / 2f - 36, 60, 72, 72);
                }
                drawCentered(cs, regular, 8.5f, new Color(100, 116, 139), w / 2f, 44,
                        "Certificate ID: " + sanitize(spec.verificationCode()) + " · Verify Online");
            }

            doc.save(out);
            return out.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to render certificate PDF.", ex);
        }
    }

    private static void drawWinnerMotif(PDPageContentStream cs, float w, float h, Color primary, Color accent) throws IOException {
        // Championship double gold frame + top gold ribbon header
        cs.setNonStrokingColor(primary);
        cs.addRect(20, h - 42, w - 40, 22);
        cs.fill();

        cs.setStrokingColor(accent);
        cs.setLineWidth(5);
        cs.addRect(20, 20, w - 40, h - 40);
        cs.stroke();

        cs.setStrokingColor(primary);
        cs.setLineWidth(1.8f);
        cs.addRect(30, 30, w - 60, h - 60);
        cs.stroke();
    }

    private static void drawRunnerUpMotif(PDPageContentStream cs, float w, float h, Color primary, Color accent) throws IOException {
        // Distinguished Silver / Blue top & bottom accent bars with corner brackets
        cs.setNonStrokingColor(new Color(226, 232, 240));
        cs.addRect(22, h - 36, w - 44, 14);
        cs.fill();

        cs.setStrokingColor(primary);
        cs.setLineWidth(4);
        cs.addRect(22, 22, w - 44, h - 44);
        cs.stroke();

        cs.setStrokingColor(new Color(148, 163, 184));
        cs.setLineWidth(2);
        cs.addRect(32, 32, w - 64, h - 64);
        cs.stroke();
    }

    private static void drawParticipationMotif(PDPageContentStream cs, float w, float h, Color primary, Color accent) throws IOException {
        // Modern clean sports left-stripe + hairline border
        cs.setNonStrokingColor(primary);
        cs.addRect(20, 20, 14, h - 40);
        cs.fill();
        cs.setNonStrokingColor(accent);
        cs.addRect(34, 20, 5, h - 40);
        cs.fill();

        cs.setStrokingColor(new Color(203, 213, 225));
        cs.setLineWidth(1.5f);
        cs.addRect(20, 20, w - 40, h - 40);
        cs.stroke();
    }

    private static void drawOptionalImage(
            PDDocument doc, PDPageContentStream cs, byte[] rawBytes, float x, float y, float w, float h
    ) {
        if (rawBytes == null || rawBytes.length == 0) return;
        try {
            BufferedImage img = ImageIO.read(new ByteArrayInputStream(rawBytes));
            if (img != null) {
                PDImageXObject pdImg = LosslessFactory.createFromImage(doc, img);
                cs.drawImage(pdImg, x, y, w, h);
            } else {
                PDImageXObject pdImg = PDImageXObject.createFromByteArray(doc, rawBytes, "img");
                cs.drawImage(pdImg, x, y, w, h);
            }
        } catch (Exception ignored) {
            // Skip undecodable optional image rather than failing PDF export
        }
    }

    public static String resolvePlaceholders(String template, CertificatePdfSpec s) {
        if (template == null) return "";
        return template
                .replace("{{PLAYER_NAME}}", nonNull(s.recipientName()))
                .replace("{{TOURNAMENT_NAME}}", nonNull(s.tournamentName()))
                .replace("{{CATEGORY_NAME}}", nonNull(s.categoryName()))
                .replace("{{ACHIEVEMENT}}", nonNull(s.awardTitle()))
                .replace("{{ORGANIZATION_NAME}}", nonNull(s.organizationName()))
                .replace("{{TOURNAMENT_DATE}}", nonNull(s.tournamentDateText()))
                .replace("{{VENUE}}", nonNull(s.venueText()))
                .replace("{{CERTIFICATE_ID}}", nonNull(s.verificationCode()))
                .replace("{{ISSUE_DATE}}", nonNull(s.issueDateText()));
    }

    private static String buildMetaLine(String venue, String tDates, String issueDate) {
        StringBuilder sb = new StringBuilder();
        if (venue != null && !venue.isBlank()) sb.append(venue.trim());
        if (tDates != null && !tDates.isBlank()) {
            if (!sb.isEmpty()) sb.append(" · ");
            sb.append(tDates.trim());
        }
        if (issueDate != null && !issueDate.isBlank()) {
            if (!sb.isEmpty()) sb.append(" · ");
            sb.append("Issued ").append(issueDate.trim());
        }
        return sb.toString();
    }

    private static PDType1Font selectFont(String family, boolean isBold) {
        String f = family == null ? "HELVETICA" : family.toUpperCase(Locale.ROOT);
        return switch (f) {
            case "TIMES" -> new PDType1Font(isBold ? Standard14Fonts.FontName.TIMES_BOLD : Standard14Fonts.FontName.TIMES_ROMAN);
            case "COURIER" -> new PDType1Font(isBold ? Standard14Fonts.FontName.COURIER_BOLD : Standard14Fonts.FontName.COURIER);
            default -> new PDType1Font(isBold ? Standard14Fonts.FontName.HELVETICA_BOLD : Standard14Fonts.FontName.HELVETICA);
        };
    }

    public static byte[] generateQrPng(String content, int size) {
        return QrCodeUtil.generatePng(content, size);
    }

    private static void drawAligned(
            PDPageContentStream cs, PDType1Font font, float size, Color color,
            String alignment, float leftOrCenterX, float rightX, float y, String text
    ) throws IOException {
        String safe = text == null ? "" : text;
        if (safe.length() > 110) safe = safe.substring(0, 107) + "...";
        float width = font.getStringWidth(safe) / 1000f * size;
        float x = switch (alignment) {
            case "LEFT" -> leftOrCenterX;
            case "RIGHT" -> Math.max(48f, rightX - width);
            default -> leftOrCenterX - width / 2f;
        };
        cs.beginText();
        cs.setFont(font, size);
        cs.setNonStrokingColor(color);
        cs.newLineAtOffset(x, y);
        cs.showText(safe);
        cs.endText();
    }

    private static void drawCentered(
            PDPageContentStream cs, PDType1Font font, float size, Color color, float centerX, float y, String text
    ) throws IOException {
        drawAligned(cs, font, size, color, "CENTER", centerX, centerX, y, text);
    }

    private static Color parseHex(String hex, Color fallback) {
        try {
            if (hex != null && hex.matches("^#[0-9A-Fa-f]{6}$")) {
                return Color.decode(hex);
            }
        } catch (Exception ignored) {
        }
        return fallback;
    }

    private static String nonNull(String s) {
        return s == null ? "" : s;
    }

    private static String sanitize(String s) {
        if (s == null) return "";
        return s.replaceAll("[^\\x20-\\x7E]", " ").trim();
    }
}
