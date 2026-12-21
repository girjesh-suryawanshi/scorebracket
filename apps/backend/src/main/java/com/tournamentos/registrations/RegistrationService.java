package com.tournamentos.registrations;

import com.tournamentos.audit.AuditService;
import com.tournamentos.players.PlayerService;
import com.tournamentos.shared.MarketingCouponHelper;
import com.tournamentos.teams.TeamService;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class RegistrationService {

    private final RegistrationRepository regRepo;
    private final RegistrationParticipantRepository participantRepo;
    private final EligibilityRecordRepository eligibilityRepo;
    private final WaitlistEntryRepository waitlistRepo;
    private final CheckInRecordRepository checkInRepo;
    private final PlayerService playerService;
    private final TeamService teamService;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;
    private final MarketingCouponHelper couponHelper;

    RegistrationService(
            RegistrationRepository regRepo,
            RegistrationParticipantRepository participantRepo,
            EligibilityRecordRepository eligibilityRepo,
            WaitlistEntryRepository waitlistRepo,
            CheckInRecordRepository checkInRepo,
            PlayerService playerService,
            TeamService teamService,
            AuditService auditService,
            JdbcTemplate jdbcTemplate,
            MarketingCouponHelper couponHelper
    ) {
        this.regRepo = regRepo;
        this.participantRepo = participantRepo;
        this.eligibilityRepo = eligibilityRepo;
        this.waitlistRepo = waitlistRepo;
        this.checkInRepo = checkInRepo;
        this.playerService = playerService;
        this.teamService = teamService;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
        this.couponHelper = couponHelper;
    }

    public record RegistrationDto(
            UUID id,
            UUID organizationId,
            UUID tournamentId,
            UUID categoryId,
            String categoryName,
            String discipline,
            String registrationCode,
            String entryType,
            String displayParticipant,
            UUID teamId,
            String partnershipStatus,
            String status,
            String paymentStatus,
            long entryFeeMinor,
            String currency,
            boolean checkedIn,
            Long waitlistPosition,
            Instant reservationExpiresAt,
            Instant createdAt
    ) {}

    public record CreateRegistrationRequest(
            @NotNull UUID categoryId,
            @NotNull UUID playerId,
            UUID partnerPlayerId,
            Boolean autoConfirmPartner,
            String couponCode
    ) {
        public CreateRegistrationRequest(UUID categoryId, UUID playerId, UUID partnerPlayerId, Boolean autoConfirmPartner) {
            this(categoryId, playerId, partnerPlayerId, autoConfirmPartner, null);
        }
    }

    @Transactional(readOnly = true)
    public List<RegistrationDto> listForTournament(UUID orgId, UUID tournamentId, String statusFilter, UUID categoryId) {
        String st = statusFilter == null ? "" : statusFilter.trim().toUpperCase(Locale.ROOT);
        return regRepo.findByTournamentIdOrderByCreatedAtDesc(tournamentId).stream()
                .filter(r -> orgId.equals(r.getOrganizationId()))
                .filter(r -> st.isEmpty() || "ALL".equals(st) || st.equals(r.getStatus()))
                .filter(r -> categoryId == null || categoryId.equals(r.getCategoryId()))
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public RegistrationDto getRegistration(UUID orgId, UUID tournamentId, UUID registrationId) {
        RegistrationEntity entity = regRepo.findByIdAndOrganizationIdAndTournamentId(registrationId, orgId, tournamentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Registration not found."));
        return toDto(entity);
    }

    /**
     * Transactional capacity-safe entry registration with pessimistic row lock on tournament_categories.
     */
    @Transactional
    public RegistrationDto register(UUID orgId, UUID tournamentId, UUID actorUserId, CreateRegistrationRequest req) {
        Map<String, Object> catRow;
        try {
            catRow = jdbcTemplate.queryForMap(
                    """
                    SELECT c.id, c.name, c.discipline, c.age_group, c.match_format, c.max_entries, c.entry_fee_minor, c.currency, c.status, t.allow_waitlist
                    FROM tournament_categories c
                    JOIN tournaments t ON t.id = c.tournament_id
                    WHERE c.id = ? AND c.tournament_id = ? AND t.organization_id = ?
                    FOR UPDATE OF c
                    """,
                    req.categoryId(),
                    tournamentId,
                    orgId
            );
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found in tournament.");
        }

        String catStatus = String.valueOf(catRow.get("status"));
        if (!"ACTIVE".equals(catStatus)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Category is not open for registration.");
        }

        String discipline = String.valueOf(catRow.get("discipline"));
        String ageGroup = String.valueOf(catRow.get("age_group"));
        String matchFormat = String.valueOf(catRow.get("match_format"));
        int maxEntries = ((Number) catRow.get("max_entries")).intValue();
        long feeMinor = ((Number) catRow.get("entry_fee_minor")).longValue();
        boolean allowWaitlist = Boolean.TRUE.equals(catRow.get("allow_waitlist"));

        playerService.verifyPlayerCategoryEligibility(orgId, req.playerId(), ageGroup, discipline);
        if (participantRepo.existsByCategoryIdAndPlayerIdAndActiveFlagTrue(req.categoryId(), req.playerId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Player already has an active registration in this category.");
        }

        UUID teamId = null;
        if ("DOUBLES".equals(matchFormat)) {
            if (req.partnerPlayerId() == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Doubles category requires partnerPlayerId.");
            }
            playerService.verifyPlayerCategoryEligibility(orgId, req.partnerPlayerId(), ageGroup, discipline);
            if (participantRepo.existsByCategoryIdAndPlayerIdAndActiveFlagTrue(req.categoryId(), req.partnerPlayerId())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Partner player already registered in this category.");
            }
            var team = teamService.createDoublesPair(
                    orgId, tournamentId, req.categoryId(),
                    req.playerId(), req.partnerPlayerId(),
                    req.autoConfirmPartner() == null || req.autoConfirmPartner(),
                    actorUserId
            );
            teamId = team.id();
        } else if (req.partnerPlayerId() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Singles category does not accept partnerPlayerId.");
        }

        Long occupiedObj = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*) FROM registrations
                WHERE category_id = ?
                  AND status IN ('APPROVED', 'RESERVED', 'PENDING')
                  AND (reservation_expires_at IS NULL OR reservation_expires_at > NOW())
                """,
                Long.class,
                req.categoryId()
        );
        long occupied = occupiedObj != null ? occupiedObj : 0L;

        Instant now = Instant.now();
        UUID registrationId = UUID.randomUUID();
        long effectiveFeeMinor = feeMinor;
        String appliedCoupon = null;
        if (feeMinor > 0 && req.couponCode() != null && !req.couponCode().isBlank()) {
            var eval = couponHelper.redeemCoupon(req.couponCode(), "ENTRY_FEE", orgId, actorUserId, registrationId, feeMinor);
            effectiveFeeMinor = eval.finalAmountMinor();
            appliedCoupon = eval.code();
        }

        String initialStatus;
        String paymentStatus = effectiveFeeMinor > 0 ? "UNPAID" : (appliedCoupon != null ? "WAIVED_BY_COUPON" : "NOT_REQUIRED");
        Instant reservationExpires = null;

        if (occupied < maxEntries) {
            if (effectiveFeeMinor > 0) {
                initialStatus = "RESERVED";
                reservationExpires = now.plus(15, ChronoUnit.MINUTES);
            } else {
                initialStatus = "APPROVED";
            }
        } else if (allowWaitlist) {
            initialStatus = "WAITLISTED";
        } else {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Category capacity is full.");
        }

        String regCode = "REG-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
        RegistrationEntity saved = regRepo.saveAndFlush(new RegistrationEntity(
                registrationId,
                orgId,
                tournamentId,
                req.categoryId(),
                teamId,
                regCode,
                matchFormat,
                initialStatus,
                paymentStatus,
                reservationExpires,
                now
        ));

        participantRepo.saveAndFlush(new RegistrationParticipantEntity(
                UUID.randomUUID(), saved.getId(), req.categoryId(), req.playerId(), now
        ));
        eligibilityRepo.save(new EligibilityRecordEntity(
                UUID.randomUUID(), saved.getId(), req.playerId(), false, false,
                "APPROVED".equals(initialStatus) ? "APPROVED" : "PENDING"
        ));
        if (req.partnerPlayerId() != null) {
            participantRepo.saveAndFlush(new RegistrationParticipantEntity(
                    UUID.randomUUID(), saved.getId(), req.categoryId(), req.partnerPlayerId(), now
            ));
            eligibilityRepo.save(new EligibilityRecordEntity(
                    UUID.randomUUID(), saved.getId(), req.partnerPlayerId(), false, false,
                    "APPROVED".equals(initialStatus) ? "APPROVED" : "PENDING"
            ));
        }

        if ("WAITLISTED".equals(initialStatus)) {
            long nextSeq = waitlistRepo.countByCategoryId(req.categoryId()) + 1;
            waitlistRepo.saveAndFlush(new WaitlistEntryEntity(
                    UUID.randomUUID(), req.categoryId(), saved.getId(), nextSeq, now
            ));
        }

        auditService.record(orgId, actorUserId, "REGISTRATION_" + initialStatus, "REGISTRATION", saved.getId().toString(), null);
        return toDto(saved);
    }

    @Transactional
    public RegistrationDto approve(UUID orgId, UUID tournamentId, UUID registrationId, UUID actorUserId) {
        RegistrationEntity reg = findOwned(orgId, tournamentId, registrationId);
        Instant now = Instant.now();
        reg.approve(actorUserId, now);
        regRepo.saveAndFlush(reg);
        for (EligibilityRecordEntity el : eligibilityRepo.findByRegistrationId(registrationId)) {
            el.markReviewed("APPROVED", actorUserId, now);
            eligibilityRepo.save(el);
        }
        auditService.record(orgId, actorUserId, "REGISTRATION_APPROVED", "REGISTRATION", registrationId.toString(), null);
        return toDto(reg);
    }

    @Transactional
    public RegistrationDto reject(UUID orgId, UUID tournamentId, UUID registrationId, UUID actorUserId) {
        RegistrationEntity reg = findOwned(orgId, tournamentId, registrationId);
        Instant now = Instant.now();
        boolean freedSlot = OCCUPIED_STATUSES.contains(reg.getStatus());
        reg.reject(now);
        regRepo.saveAndFlush(reg);
        deactivateParticipants(registrationId);
        if (freedSlot) {
            promoteNextWaitlisted(reg.getCategoryId(), now, actorUserId);
        }
        auditService.record(orgId, actorUserId, "REGISTRATION_REJECTED", "REGISTRATION", registrationId.toString(), null);
        return toDto(reg);
    }

    @Transactional
    public RegistrationDto withdraw(UUID orgId, UUID tournamentId, UUID registrationId, UUID actorUserId) {
        RegistrationEntity reg = findOwned(orgId, tournamentId, registrationId);
        Instant now = Instant.now();
        boolean freedSlot = OCCUPIED_STATUSES.contains(reg.getStatus());
        reg.withdraw(now);
        regRepo.saveAndFlush(reg);
        deactivateParticipants(registrationId);
        if (freedSlot) {
            promoteNextWaitlisted(reg.getCategoryId(), now, actorUserId);
        }
        auditService.record(orgId, actorUserId, "REGISTRATION_WITHDRAWN", "REGISTRATION", registrationId.toString(), null);
        return toDto(reg);
    }

    @Transactional
    public RegistrationDto confirmPartner(UUID orgId, UUID tournamentId, UUID registrationId, UUID actorUserId) {
        RegistrationEntity reg = findOwned(orgId, tournamentId, registrationId);
        if (reg.getTeamId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Registration has no doubles team.");
        }
        teamService.confirmPartner(orgId, reg.getTeamId(), actorUserId);
        return toDto(reg);
    }

    @Transactional
    public RegistrationDto checkIn(UUID orgId, UUID tournamentId, UUID registrationId, UUID actorUserId, String notes) {
        RegistrationEntity reg = findOwned(orgId, tournamentId, registrationId);
        if (!"APPROVED".equals(reg.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only APPROVED registrations can check in.");
        }
        if (!checkInRepo.existsByRegistrationId(registrationId)) {
            checkInRepo.saveAndFlush(new CheckInRecordEntity(
                    UUID.randomUUID(), registrationId, actorUserId, Instant.now(), notes
            ));
            auditService.record(orgId, actorUserId, "PLAYER_CHECKED_IN", "REGISTRATION", registrationId.toString(), null);
        }
        return toDto(reg);
    }

    @Transactional
    public void markPaidAndApprove(UUID orgId, UUID registrationId, UUID actorUserId) {
        RegistrationEntity reg = regRepo.findById(registrationId)
                .filter(r -> orgId.equals(r.getOrganizationId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Registration not found."));
        Instant now = Instant.now();
        reg.markPaidAndApprove(actorUserId, now);
        regRepo.saveAndFlush(reg);
        auditService.record(orgId, actorUserId, "REGISTRATION_PAID", "REGISTRATION", registrationId.toString(), null);
    }

    @Transactional
    public void markPaymentRefunded(UUID orgId, UUID registrationId, UUID actorUserId) {
        regRepo.findById(registrationId)
                .filter(r -> orgId.equals(r.getOrganizationId()))
                .ifPresent(reg -> {
                    reg.markRefunded(Instant.now());
                    regRepo.saveAndFlush(reg);
                    auditService.record(orgId, actorUserId, "REGISTRATION_REFUNDED", "REGISTRATION", registrationId.toString(), null);
                });
    }

    private void deactivateParticipants(UUID registrationId) {
        for (RegistrationParticipantEntity p : participantRepo.findByRegistrationId(registrationId)) {
            p.deactivate();
            participantRepo.saveAndFlush(p);
        }
    }

    private void promoteNextWaitlisted(UUID categoryId, Instant now, UUID actorUserId) {
        waitlistRepo.findFirstByCategoryIdAndPromotedAtIsNullOrderByPositionSeqAsc(categoryId).ifPresent(entry -> {
            regRepo.findById(entry.getRegistrationId()).ifPresent(waitReg -> {
                boolean isFree = "NOT_REQUIRED".equals(waitReg.getPaymentStatus());
                waitReg.promoteFromWaitlist(
                        isFree ? "APPROVED" : "RESERVED",
                        isFree ? null : now.plus(15, ChronoUnit.MINUTES),
                        now
                );
                regRepo.saveAndFlush(waitReg);
                entry.markPromoted(now);
                waitlistRepo.saveAndFlush(entry);
                auditService.record(waitReg.getOrganizationId(), actorUserId, "WAITLIST_PROMOTED",
                        "REGISTRATION", waitReg.getId().toString(), null);
            });
        });
    }

    private RegistrationEntity findOwned(UUID orgId, UUID tournamentId, UUID regId) {
        return regRepo.findByIdAndOrganizationIdAndTournamentId(regId, orgId, tournamentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Registration not found."));
    }

    private RegistrationDto toDto(RegistrationEntity r) {
        var catInfo = jdbcTemplate.queryForMap(
                "SELECT name, discipline, entry_fee_minor, currency FROM tournament_categories WHERE id = ?",
                r.getCategoryId()
        );
        String displayName;
        String partnershipStatus = null;
        if (r.getTeamId() != null) {
            var team = teamService.getSummary(r.getOrganizationId(), r.getTeamId());
            displayName = team.displayName();
            partnershipStatus = team.partnershipStatus();
        } else {
            var parts = participantRepo.findByRegistrationId(r.getId());
            displayName = parts.isEmpty() ? r.getRegistrationCode()
                    : playerService.getPlayer(r.getOrganizationId(), parts.get(0).getPlayerId()).fullName();
        }
        Long waitlistPos = waitlistRepo.findByRegistrationId(r.getId())
                .map(WaitlistEntryEntity::getPositionSeq)
                .orElse(null);

        return new RegistrationDto(
                r.getId(), r.getOrganizationId(), r.getTournamentId(), r.getCategoryId(),
                String.valueOf(catInfo.get("name")),
                String.valueOf(catInfo.get("discipline")),
                r.getRegistrationCode(),
                r.getEntryType(),
                displayName,
                r.getTeamId(),
                partnershipStatus,
                r.getStatus(),
                r.getPaymentStatus(),
                ((Number) catInfo.get("entry_fee_minor")).longValue(),
                String.valueOf(catInfo.get("currency")),
                checkInRepo.existsByRegistrationId(r.getId()),
                waitlistPos,
                r.getReservationExpiresAt(),
                r.getCreatedAt()
        );
    }

    private static final java.util.Set<String> OCCUPIED_STATUSES = java.util.Set.of("APPROVED", "RESERVED", "PENDING");
}
