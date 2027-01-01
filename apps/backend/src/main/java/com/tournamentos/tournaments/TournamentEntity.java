package com.tournamentos.tournaments;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.DynamicUpdate;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@DynamicUpdate
@Table(name = "tournaments")
class TournamentEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "sport_id", nullable = false)
    private UUID sportId;

    @Column(name = "rule_set_id")
    private UUID ruleSetId;

    @Column(nullable = false, length = 180)
    private String name;

    @Column(nullable = false, unique = true, length = 180)
    private String slug;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false, length = 48)
    private String level;

    @Column(name = "tournament_type", nullable = false, length = 48)
    private String tournamentType;

    @Column(name = "tags_json", columnDefinition = "TEXT")
    private String tagsJson;

    @Column(name = "custom_fields_json", columnDefinition = "TEXT")
    private String customFieldsJson;

    @Column(name = "duplicate_rule", nullable = false, length = 32)
    private String duplicateRule = "PLAYER_CATEGORY";

    @Column(name = "default_draw_format", nullable = false, length = 48)
    private String defaultDrawFormat = "KNOCKOUT";

    @Column(name = "default_separation_mode", nullable = false, length = 32)
    private String defaultSeparationMode = "FIRST_ROUND";

    @Column(name = "registration_form_template", length = 64)
    private String registrationFormTemplate;

    @Column(name = "wizard_preferences_json", columnDefinition = "TEXT")
    private String wizardPreferencesJson;

    @Column(name = "venue_name", length = 180)
    private String venueName;

    @Column(length = 100)
    private String city;

    @Column(nullable = false, length = 80)
    private String country;

    @Column(nullable = false, length = 64)
    private String timezone;

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    @Column(name = "registration_opens_at")
    private Instant registrationOpensAt;

    @Column(name = "registration_closes_at")
    private Instant registrationClosesAt;

    @Column(name = "max_players")
    private Integer maxPlayers;

    @Column(name = "allow_waitlist", nullable = false)
    private boolean allowWaitlist;

    @Column(name = "is_public", nullable = false)
    private boolean publicTournament;

    @Column(name = "check_in_enabled", nullable = false)
    private boolean checkInEnabled = true;

    @Column(name = "player_self_edit_enabled", nullable = false)
    private boolean playerSelfEditEnabled = true;

    @Column(name = "player_edit_deadline")
    private Instant playerEditDeadline;

    @Column(name = "separation_config_json", columnDefinition = "TEXT")
    private String separationConfigJson;

    @Column(name = "club_options_json", columnDefinition = "TEXT")
    private String clubOptionsJson;

    @Column(name = "banner_asset_id")
    private UUID bannerAssetId;

    @Column(name = "logo_asset_id")
    private UUID logoAssetId;

    @Column(name = "current_wizard_step", nullable = false)
    private int currentWizardStep;

    @Column(nullable = false, length = 48)
    private String status;

    @Column(name = "published_at")
    private Instant publishedAt;

    @Column(name = "created_by_user_id")
    private UUID createdByUserId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @Column(name = "deleted_by_user_id")
    private UUID deletedByUserId;

    protected TournamentEntity() {
    }

    TournamentEntity(
            UUID id,
            UUID organizationId,
            UUID sportId,
            UUID ruleSetId,
            String name,
            String slug,
            String description,
            String level,
            String tournamentType,
            String tagsJson,
            String venueName,
            String city,
            String country,
            String timezone,
            LocalDate startDate,
            LocalDate endDate,
            Instant registrationOpensAt,
            Instant registrationClosesAt,
            Integer maxPlayers,
            boolean allowWaitlist,
            boolean publicTournament,
            int currentWizardStep,
            UUID createdByUserId,
            Instant now
    ) {
        this.id = id;
        this.organizationId = organizationId;
        this.sportId = sportId;
        this.ruleSetId = ruleSetId;
        this.name = name;
        this.slug = slug;
        this.description = description;
        this.level = level;
        this.tournamentType = tournamentType;
        this.tagsJson = tagsJson;
        this.venueName = venueName;
        this.city = city;
        this.country = country;
        this.timezone = timezone;
        this.startDate = startDate;
        this.endDate = endDate;
        this.registrationOpensAt = registrationOpensAt;
        this.registrationClosesAt = registrationClosesAt;
        this.maxPlayers = maxPlayers;
        this.allowWaitlist = allowWaitlist;
        this.publicTournament = publicTournament;
        this.currentWizardStep = currentWizardStep;
        this.status = "DRAFT";
        this.createdByUserId = createdByUserId;
        this.createdAt = now;
        this.updatedAt = now;
    }

    UUID getId() { return id; }
    UUID getOrganizationId() { return organizationId; }
    UUID getSportId() { return sportId; }
    UUID getRuleSetId() { return ruleSetId; }
    String getName() { return name; }
    String getSlug() { return slug; }
    String getDescription() { return description; }
    String getLevel() { return level; }
    String getTournamentType() { return tournamentType; }
    String getTagsJson() { return tagsJson; }
    String getCustomFieldsJson() { return customFieldsJson; }
    String getDuplicateRule() { return duplicateRule; }
    String getDefaultDrawFormat() { return defaultDrawFormat; }
    String getDefaultSeparationMode() { return defaultSeparationMode; }
    String getRegistrationFormTemplate() { return registrationFormTemplate; }
    String getWizardPreferencesJson() { return wizardPreferencesJson; }
    String getVenueName() { return venueName; }
    String getCity() { return city; }
    String getCountry() { return country; }
    String getTimezone() { return timezone; }
    LocalDate getStartDate() { return startDate; }
    LocalDate getEndDate() { return endDate; }
    Instant getRegistrationOpensAt() { return registrationOpensAt; }
    Instant getRegistrationClosesAt() { return registrationClosesAt; }
    Integer getMaxPlayers() { return maxPlayers; }
    boolean isAllowWaitlist() { return allowWaitlist; }
    boolean isPublicTournament() { return publicTournament; }
    boolean isCheckInEnabled() { return checkInEnabled; }
    boolean isPlayerSelfEditEnabled() { return playerSelfEditEnabled; }
    Instant getPlayerEditDeadline() { return playerEditDeadline; }
    String getSeparationConfigJson() { return separationConfigJson; }
    String getClubOptionsJson() { return clubOptionsJson; }
    UUID getBannerAssetId() { return bannerAssetId; }
    UUID getLogoAssetId() { return logoAssetId; }
    int getCurrentWizardStep() { return currentWizardStep; }
    String getStatus() { return status; }
    Instant getPublishedAt() { return publishedAt; }
    Instant getCreatedAt() { return createdAt; }
    Instant getUpdatedAt() { return updatedAt; }
    Instant getDeletedAt() { return deletedAt; }
    UUID getDeletedByUserId() { return deletedByUserId; }

    void setName(String name) { this.name = name; }
    void setSlug(String slug) { this.slug = slug; }
    void setDescription(String description) { this.description = description; }
    void setLevel(String level) { this.level = level; }
    void setTournamentType(String tournamentType) { this.tournamentType = tournamentType; }
    void setRuleSetId(UUID ruleSetId) { this.ruleSetId = ruleSetId; }
    void setTagsJson(String tagsJson) { this.tagsJson = tagsJson; }
    void setCustomFieldsJson(String customFieldsJson) { this.customFieldsJson = customFieldsJson; }
    void setDuplicateRule(String duplicateRule) { this.duplicateRule = duplicateRule; }
    void setDefaultDrawFormat(String defaultDrawFormat) { this.defaultDrawFormat = defaultDrawFormat; }
    void setDefaultSeparationMode(String defaultSeparationMode) { this.defaultSeparationMode = defaultSeparationMode; }
    void setRegistrationFormTemplate(String registrationFormTemplate) { this.registrationFormTemplate = registrationFormTemplate; }
    void setWizardPreferencesJson(String wizardPreferencesJson) { this.wizardPreferencesJson = wizardPreferencesJson; }
    void setVenueName(String venueName) { this.venueName = venueName; }
    void setCity(String city) { this.city = city; }
    void setCountry(String country) { this.country = country; }
    void setTimezone(String timezone) { this.timezone = timezone; }
    void setStartDate(LocalDate startDate) { this.startDate = startDate; }
    void setEndDate(LocalDate endDate) { this.endDate = endDate; }
    void setRegistrationOpensAt(Instant registrationOpensAt) { this.registrationOpensAt = registrationOpensAt; }
    void setRegistrationClosesAt(Instant registrationClosesAt) { this.registrationClosesAt = registrationClosesAt; }
    void setMaxPlayers(Integer maxPlayers) { this.maxPlayers = maxPlayers; }
    void setAllowWaitlist(boolean allowWaitlist) { this.allowWaitlist = allowWaitlist; }
    void setPublicTournament(boolean publicTournament) { this.publicTournament = publicTournament; }
    void setCheckInEnabled(boolean checkInEnabled) { this.checkInEnabled = checkInEnabled; }
    void setPlayerSelfEditEnabled(boolean playerSelfEditEnabled) { this.playerSelfEditEnabled = playerSelfEditEnabled; }
    void setPlayerEditDeadline(Instant playerEditDeadline) { this.playerEditDeadline = playerEditDeadline; }
    void setSeparationConfigJson(String separationConfigJson) { this.separationConfigJson = separationConfigJson; }
    void setClubOptionsJson(String clubOptionsJson) { this.clubOptionsJson = clubOptionsJson; }
    void setBannerAssetId(UUID bannerAssetId) { this.bannerAssetId = bannerAssetId; }
    void setLogoAssetId(UUID logoAssetId) { this.logoAssetId = logoAssetId; }
    void setCurrentWizardStep(int currentWizardStep) { this.currentWizardStep = currentWizardStep; }
    void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
    void markArchived(UUID actorUserId, String archivedSlug, Instant now) {
        this.status = "ARCHIVED";
        this.publicTournament = false;
        this.slug = archivedSlug;
        this.deletedAt = now;
        this.deletedByUserId = actorUserId;
        this.updatedAt = now;
    }

    void transitionStatus(String nextStatus, Instant now) {
        this.status = nextStatus;
        if ("PUBLISHED".equals(nextStatus) && this.publishedAt == null) {
            this.publishedAt = now;
        }
        this.updatedAt = now;
    }
}
