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

    @Column(name = "tournament_id")
    private UUID tournamentId;

    @Column(nullable = false, length = 140)
    private String name;

    @Column(name = "template_type", nullable = false, length = 32)
    private String templateType = "WINNER";

    @Column(name = "preset_key", nullable = false, length = 64)
    private String presetKey = "PREMIUM_GOLD";

    @Column(nullable = false, length = 16)
    private String orientation = "LANDSCAPE";

    @Column(name = "background_style", nullable = false, length = 32)
    private String backgroundStyle = "ROYAL_BORDER";

    @Column(name = "font_family", nullable = false, length = 32)
    private String fontFamily = "HELVETICA";

    @Column(name = "font_size_scale", nullable = false, length = 16)
    private String fontSizeScale = "MEDIUM";

    @Column(name = "text_alignment", nullable = false, length = 16)
    private String textAlignment = "CENTER";

    @Column(name = "title_text", nullable = false, length = 180)
    private String titleText = "Certificate of Championship";

    @Column(name = "subtitle_text", nullable = false)
    private String subtitleText = "Presented to {{PLAYER_NAME}} for winning {{ACHIEVEMENT}} in {{CATEGORY_NAME}}";

    @Column(name = "primary_color", nullable = false, length = 16)
    private String primaryColor = "#14243A";

    @Column(name = "accent_color", nullable = false, length = 16)
    private String accentColor = "#D97706";

    @Column(name = "show_qr", nullable = false)
    private boolean showQr = true;

    @Column(name = "include_player_photo", nullable = false)
    private boolean includePlayerPhoto = true;

    @Column(name = "org_logo_asset_id")
    private UUID orgLogoAssetId;

    @Column(name = "tournament_logo_asset_id")
    private UUID tournamentLogoAssetId;

    @Column(name = "director_label", nullable = false, length = 120)
    private String directorLabel = "Tournament Director";

    @Column(name = "director_designation", nullable = false, length = 120)
    private String directorDesignation = "Organizer Signatory";

    @Column(name = "referee_label", nullable = false, length = 120)
    private String refereeLabel = "Chief Referee";

    @Column(name = "referee_designation", nullable = false, length = 120)
    private String refereeDesignation = "Technical Official";

    @Column(name = "layout_config_json", columnDefinition = "TEXT")
    private String layoutConfigJson;

    @Column(name = "is_org_reusable", nullable = false)
    private boolean orgReusable = false;

    @Column(name = "signature1_asset_id")
    private UUID signature1AssetId;

    @Column(name = "signature2_asset_id")
    private UUID signature2AssetId;

    @Column(name = "background_image_asset_id")
    private UUID backgroundImageAssetId;

    @Column(name = "background_opacity", nullable = false)
    private double backgroundOpacity = 0.18;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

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
    public String getPresetKey() { return presetKey; }
    public void setPresetKey(String presetKey) { this.presetKey = presetKey; }
    public String getOrientation() { return orientation; }
    public void setOrientation(String orientation) { this.orientation = orientation; }
    public String getBackgroundStyle() { return backgroundStyle; }
    public void setBackgroundStyle(String backgroundStyle) { this.backgroundStyle = backgroundStyle; }
    public String getFontFamily() { return fontFamily; }
    public void setFontFamily(String fontFamily) { this.fontFamily = fontFamily; }
    public String getFontSizeScale() { return fontSizeScale; }
    public void setFontSizeScale(String fontSizeScale) { this.fontSizeScale = fontSizeScale; }
    public String getTextAlignment() { return textAlignment; }
    public void setTextAlignment(String textAlignment) { this.textAlignment = textAlignment; }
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
    public boolean isIncludePlayerPhoto() { return includePlayerPhoto; }
    public void setIncludePlayerPhoto(boolean includePlayerPhoto) { this.includePlayerPhoto = includePlayerPhoto; }
    public UUID getOrgLogoAssetId() { return orgLogoAssetId; }
    public void setOrgLogoAssetId(UUID orgLogoAssetId) { this.orgLogoAssetId = orgLogoAssetId; }
    public UUID getTournamentLogoAssetId() { return tournamentLogoAssetId; }
    public void setTournamentLogoAssetId(UUID tournamentLogoAssetId) { this.tournamentLogoAssetId = tournamentLogoAssetId; }
    public String getDirectorLabel() { return directorLabel; }
    public void setDirectorLabel(String directorLabel) { this.directorLabel = directorLabel; }
    public String getDirectorDesignation() { return directorDesignation; }
    public void setDirectorDesignation(String directorDesignation) { this.directorDesignation = directorDesignation; }
    public String getRefereeLabel() { return refereeLabel; }
    public void setRefereeLabel(String refereeLabel) { this.refereeLabel = refereeLabel; }
    public String getRefereeDesignation() { return refereeDesignation; }
    public void setRefereeDesignation(String refereeDesignation) { this.refereeDesignation = refereeDesignation; }
    public String getLayoutConfigJson() { return layoutConfigJson; }
    public void setLayoutConfigJson(String layoutConfigJson) { this.layoutConfigJson = layoutConfigJson; }
    public boolean isOrgReusable() { return orgReusable; }
    public void setOrgReusable(boolean orgReusable) { this.orgReusable = orgReusable; }
    public UUID getSignature1AssetId() { return signature1AssetId; }
    public void setSignature1AssetId(UUID signature1AssetId) { this.signature1AssetId = signature1AssetId; }
    public UUID getSignature2AssetId() { return signature2AssetId; }
    public void setSignature2AssetId(UUID signature2AssetId) { this.signature2AssetId = signature2AssetId; }
    public UUID getBackgroundImageAssetId() { return backgroundImageAssetId; }
    public void setBackgroundImageAssetId(UUID backgroundImageAssetId) { this.backgroundImageAssetId = backgroundImageAssetId; }
    public double getBackgroundOpacity() { return backgroundOpacity; }
    public void setBackgroundOpacity(double backgroundOpacity) { this.backgroundOpacity = backgroundOpacity; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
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

    @Column(name = "tournament_id")
    private UUID tournamentId;

    @Column(name = "category_id")
    private UUID categoryId;

    @Column(name = "registration_id")
    private UUID registrationId;

    @Column(name = "template_id")
    private UUID templateId;

    @Column(name = "certificate_type", nullable = false, length = 32)
    private String certificateType = "WINNER";

    @Column(name = "verification_code", nullable = false, unique = true, length = 64)
    private String verificationCode;

    @Column(name = "recipient_name", nullable = false, length = 200)
    private String recipientName;

    @Column(name = "award_title", nullable = false, length = 160)
    private String awardTitle;

    @Column(name = "category_name", length = 160)
    private String categoryName;

    @Column(name = "player_photo_asset_id")
    private UUID playerPhotoAssetId;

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

    @Column(name = "rendered_spec_json", columnDefinition = "TEXT")
    private String renderedSpecJson;

    @Column(name = "share_status", nullable = false, length = 32)
    private String shareStatus = "NOT_SHARED";

    @Column(name = "last_share_channel", length = 32)
    private String lastShareChannel;

    @Column(name = "shared_at")
    private Instant sharedAt;

    @Column(name = "share_opened_at")
    private Instant shareOpenedAt;

    @Column(name = "share_count", nullable = false)
    private int shareCount = 0;

    @Column(name = "shared_by_user_id")
    private UUID sharedByUserId;

    @Column(name = "last_shared_phone", length = 32)
    private String lastSharedPhone;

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
    public String getCertificateType() { return certificateType; }
    public void setCertificateType(String certificateType) { this.certificateType = certificateType; }
    public String getVerificationCode() { return verificationCode; }
    public void setVerificationCode(String verificationCode) { this.verificationCode = verificationCode; }
    public String getRecipientName() { return recipientName; }
    public void setRecipientName(String recipientName) { this.recipientName = recipientName; }
    public String getAwardTitle() { return awardTitle; }
    public void setAwardTitle(String awardTitle) { this.awardTitle = awardTitle; }
    public String getCategoryName() { return categoryName; }
    public void setCategoryName(String categoryName) { this.categoryName = categoryName; }
    public UUID getPlayerPhotoAssetId() { return playerPhotoAssetId; }
    public void setPlayerPhotoAssetId(UUID playerPhotoAssetId) { this.playerPhotoAssetId = playerPhotoAssetId; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getRevokedReason() { return revokedReason; }
    public void setRevokedReason(String revokedReason) { this.revokedReason = revokedReason; }
    public Instant getRevokedAt() { return revokedAt; }
    public void setRevokedAt(Instant revokedAt) { this.revokedAt = revokedAt; }
    public UUID getIssuedByUserId() { return issuedByUserId; }
    public void setIssuedByUserId(UUID issuedByUserId) { this.issuedByUserId = issuedByUserId; }
    public Instant getIssuedAt() { return issuedAt; }
    public String getRenderedSpecJson() { return renderedSpecJson; }
    public void setRenderedSpecJson(String renderedSpecJson) { this.renderedSpecJson = renderedSpecJson; }
    public String getShareStatus() { return shareStatus; }
    public void setShareStatus(String shareStatus) { this.shareStatus = shareStatus; }
    public String getLastShareChannel() { return lastShareChannel; }
    public void setLastShareChannel(String lastShareChannel) { this.lastShareChannel = lastShareChannel; }
    public Instant getSharedAt() { return sharedAt; }
    public void setSharedAt(Instant sharedAt) { this.sharedAt = sharedAt; }
    public Instant getShareOpenedAt() { return shareOpenedAt; }
    public void setShareOpenedAt(Instant shareOpenedAt) { this.shareOpenedAt = shareOpenedAt; }
    public int getShareCount() { return shareCount; }
    public void setShareCount(int shareCount) { this.shareCount = shareCount; }
    public UUID getSharedByUserId() { return sharedByUserId; }
    public void setSharedByUserId(UUID sharedByUserId) { this.sharedByUserId = sharedByUserId; }
    public String getLastSharedPhone() { return lastSharedPhone; }
    public void setLastSharedPhone(String lastSharedPhone) { this.lastSharedPhone = lastSharedPhone; }
}
