package com.tournamentos.scheduling;

import com.tournamentos.audit.AuditService;
import com.tournamentos.courts.CourtEntities;
import com.tournamentos.courts.CourtService;
import com.tournamentos.venues.VenueEntity;
import com.tournamentos.venues.VenueService;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class SchedulingService {

    private final MatchScheduleRepository scheduleRepo;
    private final UmpireAssignmentRepository umpireRepo;
    private final SchedulePublicationRepository pubRepo;
    private final VenueService venueService;
    private final CourtService courtService;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;
    private final TransactionTemplate txTemplate;

    public SchedulingService(
            MatchScheduleRepository scheduleRepo,
            UmpireAssignmentRepository umpireRepo,
            SchedulePublicationRepository pubRepo,
            VenueService venueService,
            CourtService courtService,
            AuditService auditService,
            JdbcTemplate jdbcTemplate,
            PlatformTransactionManager txManager
    ) {
        this.scheduleRepo = scheduleRepo;
        this.umpireRepo = umpireRepo;
        this.pubRepo = pubRepo;
        this.venueService = venueService;
        this.courtService = courtService;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
        this.txTemplate = new TransactionTemplate(txManager);
    }

    public record ScheduledMatchDto(
            UUID matchId,
            String matchCode,
            UUID categoryId,
            String categoryCode,
            String categoryName,
            String discipline,
            int roundNumber,
            String roundName,
            int matchOrder,
            String matchStatus,
            String participantSummary,
            List<UUID> playerIds,
            List<UUID> dependsOnMatchIds,
            UUID venueId,
            String venueName,
            UUID courtId,
            String courtName,
            Instant scheduledStart,
            Instant scheduledEnd,
            String scheduleStatus,
            int scheduleVersion,
            String umpireName
    ) {}

    public record ScheduleConflictDto(
            String conflictType,
            String severity,
            UUID matchId,
            String matchCode,
            UUID relatedMatchId,
            String relatedMatchCode,
            String message
    ) {}

    public record ScheduleBoardDto(
            UUID tournamentId,
            String tournamentName,
            String timezone,
            int totalMatches,
            int scheduledMatches,
            int unscheduledMatches,
            int totalVenues,
            int totalCourts,
            int publishedVersion,
            List<CourtService.CourtDto> courts,
            List<CourtService.CourtBlockDto> blocks,
            List<ScheduledMatchDto> matches,
            List<ScheduleConflictDto> conflicts
    ) {}

    public record ScheduleMatchRequest(UUID courtId, Instant scheduledStart, Instant scheduledEnd, Integer restBufferMinutes) {}

    public record AutoScheduleRequest(
            LocalDate startDate,
            LocalTime dayStartTime,
            LocalTime dayEndTime,
            Integer matchDurationMinutes,
            Integer restBufferMinutes,
            boolean rescheduleAll
    ) {}

    public record AssignUmpireRequest(UUID userId, String umpireName) {}

    private record MatchContext(
            UUID matchId,
            String matchCode,
            UUID categoryId,
            String categoryCode,
            String categoryName,
            String discipline,
            int roundNumber,
            String roundName,
            int matchOrder,
            String status,
            String participantSummary,
            Set<UUID> playerIds,
            List<UUID> dependsOnMatchIds
    ) {}

    @Transactional(readOnly = true)
    public ScheduleBoardDto getScheduleBoard(UUID orgId, UUID tournamentId) {
        Map<String, Object> tRow = requireTournament(orgId, tournamentId);
        List<VenueService.VenueDto> venues = venueService.listVenues(orgId);
        List<CourtService.CourtDto> courts = courtService.listCourtsByOrganization(orgId);
        List<CourtService.CourtBlockDto> blocks = courtService.listBlocks(orgId).stream()
                .filter(b -> b.tournamentId() == null || b.tournamentId().equals(tournamentId))
                .toList();

        List<MatchContext> contexts = loadTournamentMatches(orgId, tournamentId);
        Map<UUID, SchedulingEntities.MatchScheduleEntity> byMatch = new HashMap<>();
        scheduleRepo.findByTournamentIdAndOrganizationIdOrderByScheduledStartAsc(tournamentId, orgId)
                .forEach(s -> byMatch.put(s.getMatchId(), s));

        Map<UUID, String> umpireByMatch = new HashMap<>();
        umpireRepo.findByTournamentIdAndOrganizationId(tournamentId, orgId)
                .forEach(u -> umpireByMatch.put(u.getMatchId(), u.getUmpireName()));

        Map<UUID, String> venueNames = new HashMap<>();
        venues.forEach(v -> venueNames.put(v.id(), v.name()));
        Map<UUID, String> courtNames = new HashMap<>();
        courts.forEach(c -> courtNames.put(c.id(), c.name()));

        List<ScheduledMatchDto> matchDtos = new ArrayList<>();
        int scheduledCount = 0;
        for (MatchContext ctx : contexts) {
            SchedulingEntities.MatchScheduleEntity s = byMatch.get(ctx.matchId());
            if (s != null && !"CANCELLED".equalsIgnoreCase(s.getStatus())) scheduledCount++;
            matchDtos.add(new ScheduledMatchDto(
                    ctx.matchId(), ctx.matchCode(), ctx.categoryId(), ctx.categoryCode(), ctx.categoryName(),
                    ctx.discipline(), ctx.roundNumber(), ctx.roundName(), ctx.matchOrder(), ctx.status(),
                    ctx.participantSummary(), new ArrayList<>(ctx.playerIds()), ctx.dependsOnMatchIds(),
                    s != null ? s.getVenueId() : null,
                    s != null ? venueNames.getOrDefault(s.getVenueId(), "Venue") : null,
                    s != null ? s.getCourtId() : null,
                    s != null ? courtNames.getOrDefault(s.getCourtId(), "Court") : null,
                    s != null ? s.getScheduledStart() : null,
                    s != null ? s.getScheduledEnd() : null,
                    s != null ? s.getStatus() : "UNSCHEDULED",
                    s != null ? s.getScheduleVersion() : 0,
                    umpireByMatch.get(ctx.matchId())
            ));
        }

        List<ScheduleConflictDto> conflicts = detectConflictsInternal(contexts, byMatch, blocks, 15);
        int latestPubVersion = pubRepo.findByTournamentIdAndOrganizationIdOrderByVersionNumberDesc(tournamentId, orgId)
                .stream().mapToInt(SchedulingEntities.SchedulePublicationEntity::getVersionNumber).max().orElse(0);

        return new ScheduleBoardDto(
                tournamentId,
                (String) tRow.get("name"),
                (String) tRow.get("timezone"),
                contexts.size(),
                scheduledCount,
                contexts.size() - scheduledCount,
                venues.size(),
                courts.size(),
                latestPubVersion,
                courts,
                blocks,
                matchDtos,
                conflicts
        );
    }

    public ScheduledMatchDto scheduleMatch(UUID orgId, UUID tournamentId, UUID matchId, UUID actorUserId, ScheduleMatchRequest req) {
        if (req == null || req.courtId() == null || req.scheduledStart() == null || req.scheduledEnd() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "courtId, scheduledStart, and scheduledEnd are required.");
        }
        if (!req.scheduledEnd().isAfter(req.scheduledStart())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "scheduledEnd must be after scheduledStart.");
        }
        int restMin = req.restBufferMinutes() != null ? Math.max(0, req.restBufferMinutes()) : 15;

        try {
            txTemplate.executeWithoutResult(status -> {
                requireTournament(orgId, tournamentId);
                CourtEntities.CourtEntity court = courtService.requireCourt(orgId, req.courtId());
                if ("MAINTENANCE".equalsIgnoreCase(court.getStatus()) || "UNAVAILABLE".equalsIgnoreCase(court.getStatus())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Court " + court.getName() + " is marked " + court.getStatus() + ".");
                }
                List<MatchContext> contexts = loadTournamentMatches(orgId, tournamentId);
                MatchContext target = contexts.stream()
                        .filter(m -> m.matchId().equals(matchId))
                        .findFirst()
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Schedulable match not found."));

                // 1. Check court maintenance/break blocks
                List<CourtService.CourtBlockDto> overlappingBlocks = courtService.findOverlappingBlocks(
                        court.getId(), req.scheduledStart(), req.scheduledEnd());
                if (!overlappingBlocks.isEmpty()) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Court block overlaps window: " + overlappingBlocks.get(0).title());
                }

                // 2. Check existing schedules on this tournament for court overlap, player multi-category overlap, and dependency order
                List<SchedulingEntities.MatchScheduleEntity> existing = scheduleRepo
                        .findByTournamentIdAndOrganizationIdOrderByScheduledStartAsc(tournamentId, orgId);
                Map<UUID, MatchContext> ctxMap = new HashMap<>();
                contexts.forEach(c -> ctxMap.put(c.matchId(), c));

                Instant windowStartWithRest = req.scheduledStart().minusSeconds(restMin * 60L);
                Instant windowEndWithRest = req.scheduledEnd().plusSeconds(restMin * 60L);

                for (SchedulingEntities.MatchScheduleEntity other : existing) {
                    if (other.getMatchId().equals(matchId) || "CANCELLED".equalsIgnoreCase(other.getStatus())) {
                        continue;
                    }
                    // Court overlap
                    if (other.getCourtId().equals(court.getId())
                            && overlaps(other.getScheduledStart(), other.getScheduledEnd(), req.scheduledStart(), req.scheduledEnd())) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "Court is already booked during this time window.");
                    }
                    MatchContext otherCtx = ctxMap.get(other.getMatchId());
                    if (otherCtx == null) continue;

                    // Multi-category player overlap + rest gap
                    if (sharesAnyPlayer(target.playerIds(), otherCtx.playerIds())
                            && overlaps(other.getScheduledStart(), other.getScheduledEnd(), windowStartWithRest, windowEndWithRest)) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT,
                                "Player overlap or rest gap violation with match " + otherCtx.matchCode() + ".");
                    }

                    // Dependency order: prerequisite finishes before target starts
                    if (target.dependsOnMatchIds().contains(other.getMatchId())) {
                        Instant earliestAllowed = other.getScheduledEnd().plusSeconds(restMin * 60L);
                        if (req.scheduledStart().isBefore(earliestAllowed)) {
                            throw new ResponseStatusException(HttpStatus.CONFLICT,
                                    "Match depends on " + otherCtx.matchCode() + " finishing with " + restMin + "m rest.");
                        }
                    }
                    // Downstream match starts after target finishes
                    if (otherCtx.dependsOnMatchIds().contains(matchId)) {
                        Instant earliestDownstream = req.scheduledEnd().plusSeconds(restMin * 60L);
                        if (other.getScheduledStart().isBefore(earliestDownstream)) {
                            throw new ResponseStatusException(HttpStatus.CONFLICT,
                                    "Downstream match " + otherCtx.matchCode() + " is scheduled too early.");
                        }
                    }
                }

                SchedulingEntities.MatchScheduleEntity entity = scheduleRepo.findByMatchIdAndOrganizationId(matchId, orgId)
                        .orElseGet(SchedulingEntities.MatchScheduleEntity::new);
                boolean isNew = entity.getId() == null;
                entity.setOrganizationId(orgId);
                entity.setTournamentId(tournamentId);
                entity.setMatchId(matchId);
                entity.setVenueId(court.getVenueId());
                entity.setCourtId(court.getId());
                entity.setScheduledStart(req.scheduledStart());
                entity.setScheduledEnd(req.scheduledEnd());
                entity.setStatus("DRAFT");
                entity.setScheduleVersion(isNew ? 1 : entity.getScheduleVersion() + 1);
                entity.setCreatedByUserId(actorUserId);
                entity.setUpdatedAt(Instant.now());
                scheduleRepo.saveAndFlush(entity);

                auditService.record(orgId, actorUserId, "MATCH_SCHEDULED", "Match", matchId.toString(),
                        "{\"court\":\"" + court.getName() + "\",\"start\":\"" + req.scheduledStart() + "\"}");
            });
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Court time slot conflicts with an existing booking.");
        }

        return getScheduleBoard(orgId, tournamentId).matches().stream()
                .filter(m -> m.matchId().equals(matchId))
                .findFirst()
                .orElseThrow();
    }

    @Transactional
    public ScheduleBoardDto autoSchedule(UUID orgId, UUID tournamentId, UUID actorUserId, AutoScheduleRequest req) {
        Map<String, Object> tRow = requireTournament(orgId, tournamentId);
        String tzStr = (String) tRow.getOrDefault("timezone", "Asia/Kolkata");
        ZoneId zone = ZoneId.of(tzStr != null && !tzStr.isBlank() ? tzStr : "Asia/Kolkata");

        LocalDate baseDate = (req != null && req.startDate() != null) ? req.startDate()
                : (tRow.get("start_date") != null ? LocalDate.parse(tRow.get("start_date").toString()) : LocalDate.now(zone));
        LocalTime dayStart = (req != null && req.dayStartTime() != null) ? req.dayStartTime() : LocalTime.of(9, 0);
        LocalTime dayEnd = (req != null && req.dayEndTime() != null) ? req.dayEndTime() : LocalTime.of(20, 0);
        int durationMin = (req != null && req.matchDurationMinutes() != null && req.matchDurationMinutes() >= 15)
                ? req.matchDurationMinutes() : 45;
        int restMin = (req != null && req.restBufferMinutes() != null && req.restBufferMinutes() >= 0)
                ? req.restBufferMinutes() : 15;
        boolean rescheduleAll = req != null && req.rescheduleAll();

        List<CourtService.CourtDto> activeCourts = courtService.listCourtsByOrganization(orgId).stream()
                .filter(c -> "AVAILABLE".equalsIgnoreCase(c.status()) || "IN_USE".equalsIgnoreCase(c.status()))
                .toList();
        if (activeCourts.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Add at least one available court before auto-scheduling.");
        }

        if (rescheduleAll) {
            jdbcTemplate.update("DELETE FROM match_schedules WHERE tournament_id = ? AND organization_id = ?", tournamentId, orgId);
        }

        List<MatchContext> contexts = loadTournamentMatches(orgId, tournamentId);
        contexts.sort(Comparator.comparingInt(MatchContext::roundNumber).thenComparingInt(MatchContext::matchOrder));

        Map<UUID, SchedulingEntities.MatchScheduleEntity> assigned = new LinkedHashMap<>();
        if (!rescheduleAll) {
            scheduleRepo.findByTournamentIdAndOrganizationIdOrderByScheduledStartAsc(tournamentId, orgId)
                    .stream().filter(s -> !"CANCELLED".equalsIgnoreCase(s.getStatus()))
                    .forEach(s -> assigned.put(s.getMatchId(), s));
        }

        List<CourtService.CourtBlockDto> blocks = courtService.listBlocks(orgId);
        Map<UUID, MatchContext> ctxMap = new HashMap<>();
        contexts.forEach(c -> ctxMap.put(c.matchId(), c));

        // Build candidate time grid across up to 14 tournament days
        List<Instant> candidateStarts = new ArrayList<>();
        for (int d = 0; d < 14; d++) {
            LocalDate date = baseDate.plusDays(d);
            LocalTime t = dayStart;
            while (!t.plusMinutes(durationMin).isAfter(dayEnd)) {
                candidateStarts.add(ZonedDateTime.of(date, t, zone).toInstant());
                t = t.plusMinutes(durationMin);
            }
        }

        for (MatchContext m : contexts) {
            if (assigned.containsKey(m.matchId())) continue;

            // Earliest start respects prerequisites
            Instant earliestStart = Instant.EPOCH;
            for (UUID depId : m.dependsOnMatchIds()) {
                SchedulingEntities.MatchScheduleEntity depSched = assigned.get(depId);
                if (depSched != null) {
                    Instant reqAfter = depSched.getScheduledEnd().plusSeconds(restMin * 60L);
                    if (reqAfter.isAfter(earliestStart)) earliestStart = reqAfter;
                }
            }

            SchedulingEntities.MatchScheduleEntity placed = null;
            for (Instant start : candidateStarts) {
                if (start.isBefore(earliestStart)) continue;
                Instant end = start.plusSeconds(durationMin * 60L);
                Instant restWinStart = start.minusSeconds(restMin * 60L);
                Instant restWinEnd = end.plusSeconds(restMin * 60L);

                // Check player conflict with already-assigned matches
                boolean playerBusy = false;
                for (SchedulingEntities.MatchScheduleEntity existing : assigned.values()) {
                    MatchContext otherCtx = ctxMap.get(existing.getMatchId());
                    if (otherCtx != null && sharesAnyPlayer(m.playerIds(), otherCtx.playerIds())
                            && overlaps(existing.getScheduledStart(), existing.getScheduledEnd(), restWinStart, restWinEnd)) {
                        playerBusy = true;
                        break;
                    }
                }
                if (playerBusy) continue;

                // Pick first free court at [start, end)
                for (CourtService.CourtDto court : activeCourts) {
                    boolean courtBlocked = blocks.stream().anyMatch(b ->
                            b.courtId().equals(court.id()) && overlaps(b.blockStart(), b.blockEnd(), start, end));
                    if (courtBlocked) continue;

                    boolean courtBusy = assigned.values().stream().anyMatch(existing ->
                            existing.getCourtId().equals(court.id()) && overlaps(existing.getScheduledStart(), existing.getScheduledEnd(), start, end));
                    if (courtBusy) continue;

                    SchedulingEntities.MatchScheduleEntity entity = new SchedulingEntities.MatchScheduleEntity();
                    entity.setOrganizationId(orgId);
                    entity.setTournamentId(tournamentId);
                    entity.setMatchId(m.matchId());
                    entity.setVenueId(court.venueId());
                    entity.setCourtId(court.id());
                    entity.setScheduledStart(start);
                    entity.setScheduledEnd(end);
                    entity.setStatus("DRAFT");
                    entity.setScheduleVersion(1);
                    entity.setCreatedByUserId(actorUserId);
                    placed = scheduleRepo.saveAndFlush(entity);
                    assigned.put(m.matchId(), placed);
                    break;
                }
                if (placed != null) break;
            }
        }

        auditService.record(orgId, actorUserId, "SCHEDULE_AUTO_GENERATED", "Tournament", tournamentId.toString(),
                "{\"scheduled\":" + assigned.size() + ",\"total\":" + contexts.size() + "}");
        return getScheduleBoard(orgId, tournamentId);
    }

    @Transactional
    public ScheduleBoardDto publishSchedule(UUID orgId, UUID tournamentId, UUID actorUserId) {
        ScheduleBoardDto board = getScheduleBoard(orgId, tournamentId);
        if (!board.conflicts().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Resolve " + board.conflicts().size() + " scheduling conflict(s) before publishing.");
        }
        List<SchedulingEntities.MatchScheduleEntity> list = scheduleRepo
                .findByTournamentIdAndOrganizationIdOrderByScheduledStartAsc(tournamentId, orgId);
        if (list.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Schedule at least one match before publishing.");
        }
        Instant now = Instant.now();
        int nextVer = board.publishedVersion() + 1;
        for (SchedulingEntities.MatchScheduleEntity s : list) {
            if (!"CANCELLED".equalsIgnoreCase(s.getStatus())) {
                s.setStatus("PUBLISHED");
                s.setPublishedAt(now);
                s.setScheduleVersion(nextVer);
                s.setUpdatedAt(now);
                scheduleRepo.save(s);
            }
        }
        SchedulingEntities.SchedulePublicationEntity pub = new SchedulingEntities.SchedulePublicationEntity();
        pub.setOrganizationId(orgId);
        pub.setTournamentId(tournamentId);
        pub.setVersionNumber(nextVer);
        pub.setScheduledCount(list.size());
        pub.setPublishedByUserId(actorUserId);
        pubRepo.saveAndFlush(pub);

        auditService.record(orgId, actorUserId, "SCHEDULE_PUBLISHED", "Tournament", tournamentId.toString(),
                "{\"version\":" + nextVer + ",\"matches\":" + list.size() + "}");
        return getScheduleBoard(orgId, tournamentId);
    }

    @Transactional
    public void unscheduleMatch(UUID orgId, UUID tournamentId, UUID matchId, UUID actorUserId) {
        requireTournament(orgId, tournamentId);
        scheduleRepo.deleteByMatchIdAndOrganizationId(matchId, orgId);
        auditService.record(orgId, actorUserId, "MATCH_UNSCHEDULED", "Match", matchId.toString(), "{}");
    }

    @Transactional
    public void assignUmpire(UUID orgId, UUID tournamentId, UUID matchId, UUID actorUserId, AssignUmpireRequest req) {
        requireTournament(orgId, tournamentId);
        if (req == null || req.umpireName() == null || req.umpireName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "umpireName is required.");
        }
        SchedulingEntities.UmpireAssignmentEntity u = umpireRepo.findByMatchIdAndOrganizationId(matchId, orgId)
                .orElseGet(SchedulingEntities.UmpireAssignmentEntity::new);
        u.setOrganizationId(orgId);
        u.setTournamentId(tournamentId);
        u.setMatchId(matchId);
        u.setUserId(req.userId());
        u.setUmpireName(req.umpireName().trim());
        u.setAssignedAt(Instant.now());
        umpireRepo.saveAndFlush(u);
        auditService.record(orgId, actorUserId, "UMPIRE_ASSIGNED", "Match", matchId.toString(), "{\"umpire\":\"" + u.getUmpireName() + "\"}");
    }

    private List<ScheduleConflictDto> detectConflictsInternal(
            List<MatchContext> contexts,
            Map<UUID, SchedulingEntities.MatchScheduleEntity> byMatch,
            List<CourtService.CourtBlockDto> blocks,
            int restMin
    ) {
        List<ScheduleConflictDto> conflicts = new ArrayList<>();
        Map<UUID, MatchContext> ctxMap = new HashMap<>();
        contexts.forEach(c -> ctxMap.put(c.matchId(), c));

        List<SchedulingEntities.MatchScheduleEntity> active = new ArrayList<>();
        for (MatchContext c : contexts) {
            SchedulingEntities.MatchScheduleEntity s = byMatch.get(c.matchId());
            if (s != null && !"CANCELLED".equalsIgnoreCase(s.getStatus())) active.add(s);
        }

        for (int i = 0; i < active.size(); i++) {
            SchedulingEntities.MatchScheduleEntity a = active.get(i);
            MatchContext ca = ctxMap.get(a.getMatchId());

            for (CourtService.CourtBlockDto b : blocks) {
                if (b.courtId().equals(a.getCourtId()) && overlaps(a.getScheduledStart(), a.getScheduledEnd(), b.blockStart(), b.blockEnd())) {
                    conflicts.add(new ScheduleConflictDto("COURT_BLOCK", "HARD", ca.matchId(), ca.matchCode(),
                            null, null, ca.matchCode() + " overlaps block " + b.title()));
                }
            }

            for (UUID depId : ca.dependsOnMatchIds()) {
                SchedulingEntities.MatchScheduleEntity depSched = byMatch.get(depId);
                MatchContext depCtx = ctxMap.get(depId);
                if (depSched != null && depCtx != null && a.getScheduledStart().isBefore(depSched.getScheduledEnd())) {
                    conflicts.add(new ScheduleConflictDto("DEPENDENCY_ORDER", "HARD", ca.matchId(), ca.matchCode(),
                            depCtx.matchId(), depCtx.matchCode(), ca.matchCode() + " starts before prerequisite " + depCtx.matchCode()));
                }
            }

            for (int j = i + 1; j < active.size(); j++) {
                SchedulingEntities.MatchScheduleEntity b = active.get(j);
                MatchContext cb = ctxMap.get(b.getMatchId());

                if (a.getCourtId().equals(b.getCourtId()) && overlaps(a.getScheduledStart(), a.getScheduledEnd(), b.getScheduledStart(), b.getScheduledEnd())) {
                    conflicts.add(new ScheduleConflictDto("COURT_OVERLAP", "HARD", ca.matchId(), ca.matchCode(),
                            cb.matchId(), cb.matchCode(), "Court double booking between " + ca.matchCode() + " and " + cb.matchCode()));
                }
                Instant restStart = a.getScheduledStart().minusSeconds(restMin * 60L);
                Instant restEnd = a.getScheduledEnd().plusSeconds(restMin * 60L);
                if (sharesAnyPlayer(ca.playerIds(), cb.playerIds()) && overlaps(b.getScheduledStart(), b.getScheduledEnd(), restStart, restEnd)) {
                    conflicts.add(new ScheduleConflictDto("PLAYER_OVERLAP", "HARD", ca.matchId(), ca.matchCode(),
                            cb.matchId(), cb.matchCode(), "Shared player / rest conflict between " + ca.matchCode() + " and " + cb.matchCode()));
                }
            }
        }
        return conflicts;
    }

    private List<MatchContext> loadTournamentMatches(UUID orgId, UUID tournamentId) {
        List<Map<String, Object>> matchRows = jdbcTemplate.queryForList("""
                SELECT m.id, m.match_code, m.category_id, c.code AS cat_code, c.name AS cat_name, c.discipline,
                       m.round_number, m.round_name, m.match_order, m.status
                FROM matches m
                JOIN tournament_categories c ON c.id = m.category_id
                WHERE m.tournament_id = ? AND m.organization_id = ? AND m.is_bye = FALSE
                ORDER BY c.sort_order ASC, m.round_number ASC, m.match_order ASC
                """, tournamentId, orgId);

        Map<UUID, List<String>> namesByMatch = new HashMap<>();
        Map<UUID, Set<UUID>> playersByMatch = new HashMap<>();
        jdbcTemplate.query("""
                SELECT mp.match_id, mp.display_name, rp.player_id
                FROM match_participants mp
                JOIN matches m ON m.id = mp.match_id
                LEFT JOIN registration_participants rp ON rp.registration_id = mp.registration_id AND rp.active_flag = TRUE
                WHERE m.tournament_id = ? AND m.organization_id = ?
                ORDER BY mp.slot_number ASC
                """, rs -> {
            UUID mid = rs.getObject("match_id", UUID.class);
            String dn = rs.getString("display_name");
            UUID pid = rs.getObject("player_id", UUID.class);
            List<String> list = namesByMatch.computeIfAbsent(mid, k -> new ArrayList<>());
            if (dn != null && !list.contains(dn)) list.add(dn);
            if (pid != null) playersByMatch.computeIfAbsent(mid, k -> new HashSet<>()).add(pid);
        }, tournamentId, orgId);

        Map<UUID, List<UUID>> depsByTarget = new HashMap<>();
        jdbcTemplate.query("""
                SELECT md.target_match_id, md.source_match_id
                FROM match_dependencies md
                JOIN matches m ON m.id = md.target_match_id
                WHERE m.tournament_id = ? AND m.organization_id = ?
                """, rs -> {
            UUID tid = rs.getObject("target_match_id", UUID.class);
            UUID sid = rs.getObject("source_match_id", UUID.class);
            depsByTarget.computeIfAbsent(tid, k -> new ArrayList<>()).add(sid);
        }, tournamentId, orgId);

        List<MatchContext> list = new ArrayList<>();
        for (Map<String, Object> r : matchRows) {
            UUID mid = (UUID) r.get("id");
            List<String> names = namesByMatch.getOrDefault(mid, List.of("TBD", "TBD"));
            String summary = names.size() >= 2 ? names.get(0) + " vs " + names.get(1) : String.join(" vs ", names);
            list.add(new MatchContext(
                    mid,
                    (String) r.get("match_code"),
                    (UUID) r.get("category_id"),
                    (String) r.get("cat_code"),
                    (String) r.get("cat_name"),
                    (String) r.get("discipline"),
                    ((Number) r.get("round_number")).intValue(),
                    (String) r.get("round_name"),
                    ((Number) r.get("match_order")).intValue(),
                    (String) r.get("status"),
                    summary,
                    playersByMatch.getOrDefault(mid, Set.of()),
                    depsByTarget.getOrDefault(mid, List.of())
            ));
        }
        return list;
    }

    private Map<String, Object> requireTournament(UUID orgId, UUID tournamentId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id, name, timezone, start_date FROM tournaments WHERE id = ? AND organization_id = ?",
                tournamentId, orgId);
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found.");
        }
        return rows.get(0);
    }

    private static boolean overlaps(Instant aStart, Instant aEnd, Instant bStart, Instant bEnd) {
        return aStart.isBefore(bEnd) && bStart.isBefore(aEnd);
    }

    private static boolean sharesAnyPlayer(Set<UUID> a, Set<UUID> b) {
        if (a.isEmpty() || b.isEmpty()) return false;
        for (UUID id : a) {
            if (b.contains(id)) return true;
        }
        return false;
    }
}
