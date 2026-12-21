package com.tournamentos.certificates;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "certificate_templates")
class CertificateTemplateEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "tournament_id", nullable = false)
    private UUID tournamentId;

    @Column(nullable = false, length = 140)
    private String name;

    @Column(name = "template_type", nullable = false, length = 32)
    private String templateType = "WINNER";

    @Column(name = "title_text", nullable = false, length = 180)
    private String titleText = "Certificate of Achievement";

    @Column(name = "subtitle_text", nullable = false)
    private String subtitleText = "Presented in recognition of excellence on court";

    @Column(name = "primary_color", nullable = false, length = 16)
    private String primaryColor = "#0755FF";

    @Column(name = "accent_color", nullable = false, length = 16)
    private String accentColor = "#F4B400";

    @Column(name = "show_qr", nullable = false)
    private boolean showQr = true;

    @Column(name = "director_label", nullable = false, length = 120)
    private String directorLabel = "Tournament Director";

    @Column(name = "referee_label", nullable = false, length = 120)
    private String refereeLabel = "Chief Referee";

    @Column(nullable = false, length = 32)
    private String status = "ACTIVE";

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public UUID getTournamentId() { return tournamentId; }
    public void setTournamentId(UUID tournamentId) { this.tournamentId = tournamentId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getTemplateType() { return templateType; }
    public void setTemplateType(String templateType) { this.templateType = templateType; }
    public String getTitleText() { return titleText; }
    public void setTitleText(String titleText) { this.titleText = titleText; }
    public String getSubtitleText() { return subtitleText; }
    public void setSubtitleText(String subtitleText) { this.subtitleText = subtitleText; }
    public String getPrimaryColor() { return primaryColor; }
    public void setPrimaryColor(String primaryColor) { this.primaryColor = primaryColor; }
    public String getAccentColor() { return accentColor; }
    public void setAccentColor(String accentColor) { this.accentColor = accentColor; }
    public boolean isShowQr() { return showQr; }
    public void setShowQr(boolean showQr) { this.showQr = showQr; }
    public String getDirectorLabel() { return directorLabel; }
    public void setDirectorLabel(String directorLabel) { this.directorLabel = directorLabel; }
    public String getRefereeLabel() { return refereeLabel; }
    public void setRefereeLabel(String refereeLabel) { this.refereeLabel = refereeLabel; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}

@Entity
@Table(name = "certificates")
class CertificateEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "tournament_id", nullable = false)
    private UUID tournamentId;

    @Column(name = "category_id")
    private UUID categoryId;

    @Column(name = "registration_id")
    private UUID registrationId;

    @Column(name = "template_id")
    private UUID templateId;

    @Column(name = "verification_code", nullable = false, unique = true, length = 64)
    private String verificationCode;

    @Column(name = "recipient_name", nullable = false, length = 200)
    private String recipientName;

    @Column(name = "award_title", nullable = false, length = 160)
    private String awardTitle;

    @Column(name = "category_name", length = 160)
    private String categoryName;

    @Column(nullable = false, length = 32)
    private String status = "ISSUED";

    @Column(name = "revoked_reason")
    private String revokedReason;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    @Column(name = "issued_by_user_id")
    private UUID issuedByUserId;

    @Column(name = "issued_at", nullable = false, updatable = false)
    private Instant issuedAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public UUID getTournamentId() { return tournamentId; }
    public void setTournamentId(UUID tournamentId) { this.tournamentId = tournamentId; }
    public UUID getCategoryId() { return categoryId; }
    public void setCategoryId(UUID categoryId) { this.categoryId = categoryId; }
    public UUID getRegistrationId() { return registrationId; }
    public void setRegistrationId(UUID registrationId) { this.registrationId = registrationId; }
    public UUID getTemplateId() { return templateId; }
    public void setTemplateId(UUID templateId) { this.templateId = templateId; }
    public String getVerificationCode() { return verificationCode; }
    public void setVerificationCode(String verificationCode) { this.verificationCode = verificationCode; }
    public String getRecipientName() { return recipientName; }
    public void setRecipientName(String recipientName) { this.recipientName = recipientName; }
    public String getAwardTitle() { return awardTitle; }
    public void setAwardTitle(String awardTitle) { this.awardTitle = awardTitle; }
    public String getCategoryName() { return categoryName; }
    public void setCategoryName(String categoryName) { this.categoryName = categoryName; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getRevokedReason() { return revokedReason; }
    public void setRevokedReason(String revokedReason) { this.revokedReason = revokedReason; }
    public Instant getRevokedAt() { return revokedAt; }
    public void setRevokedAt(Instant revokedAt) { this.revokedAt = revokedAt; }
    public UUID getIssuedByUserId() { return issuedByUserId; }
    public void setIssuedByUserId(UUID issuedByUserId) { this.issuedByUserId = issuedByUserId; }
    public Instant getIssuedAt() { return issuedAt; }
}
