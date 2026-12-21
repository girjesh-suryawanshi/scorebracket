package com.tournamentos.courts;

import com.tournamentos.audit.AuditService;
import com.tournamentos.venues.VenueService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class CourtService {

    private static final Set<String> ALLOWED_STATUSES = Set.of("AVAILABLE", "IN_USE", "MAINTENANCE", "UNAVAILABLE");
    private static final Set<String> ALLOWED_TYPES = Set.of("STANDARD", "SHOW_COURT", "PRACTICE");

    private final CourtRepository courtRepo;
    private final CourtAvailabilityRepository availabilityRepo;
    private final CourtBlockRepository blockRepo;
    private final VenueService venueService;
    private final AuditService auditService;

    public CourtService(
            CourtRepository courtRepo,
            CourtAvailabilityRepository availabilityRepo,
            CourtBlockRepository blockRepo,
            VenueService venueService,
            AuditService auditService
    ) {
        this.courtRepo = courtRepo;
        this.availabilityRepo = availabilityRepo;
        this.blockRepo = blockRepo;
        this.venueService = venueService;
        this.auditService = auditService;
    }

    public record CourtDto(
            UUID id,
            UUID venueId,
            String name,
            int courtNumber,
            String hallName,
            String courtType,
            String status
    ) {}

    public record CourtBlockDto(
            UUID id,
            UUID courtId,
            UUID tournamentId,
            String title,
            String blockType,
            Instant blockStart,
            Instant blockEnd
    ) {}

    public record CourtAvailabilityDto(
            UUID id,
            UUID courtId,
            LocalDate availableDate,
            LocalTime startTime,
            LocalTime endTime,
            String notes
    ) {}

    public record CreateCourtRequest(String name, Integer courtNumber, String hallName, String courtType) {}
    public record UpdateCourtStatusRequest(String status) {}
    public record CreateAvailabilityRequest(LocalDate availableDate, LocalTime startTime, LocalTime endTime, String notes) {}
    public record CreateBlockRequest(UUID tournamentId, String title, String blockType, Instant blockStart, Instant blockEnd) {}

    @Transactional(readOnly = true)
    public List<CourtDto> listCourtsByOrganization(UUID orgId) {
        return courtRepo.findByOrganizationIdOrderByCourtNumberAscNameAsc(orgId).stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<CourtDto> listCourtsByVenue(UUID orgId, UUID venueId) {
        venueService.requireVenue(orgId, venueId);
        return courtRepo.findByVenueIdAndOrganizationIdOrderByCourtNumberAscNameAsc(venueId, orgId).stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public CourtDto createCourt(UUID orgId, UUID venueId, UUID actorUserId, CreateCourtRequest req) {
        venueService.requireVenue(orgId, venueId);
        if (req == null || req.name() == null || req.name().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Court name is required.");
        }
        String name = req.name().trim();
        if (courtRepo.existsByVenueIdAndNameIgnoreCase(venueId, name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Court with this name already exists in venue.");
        }
        String type = req.courtType() != null && ALLOWED_TYPES.contains(req.courtType().toUpperCase())
                ? req.courtType().toUpperCase() : "STANDARD";
        CourtEntities.CourtEntity c = new CourtEntities.CourtEntity();
        c.setOrganizationId(orgId);
        c.setVenueId(venueId);
        c.setName(name);
        c.setCourtNumber(req.courtNumber() != null && req.courtNumber() >= 1
                ? req.courtNumber()
                : courtRepo.findByVenueIdAndOrganizationIdOrderByCourtNumberAscNameAsc(venueId, orgId).size() + 1);
        c.setHallName(req.hallName());
        c.setCourtType(type);
        c.setStatus("AVAILABLE");
        CourtEntities.CourtEntity saved = courtRepo.saveAndFlush(c);
        auditService.record(orgId, actorUserId, "COURT_CREATED", "Court", saved.getId().toString(), "{\"name\":\"" + saved.getName() + "\"}");
        return toDto(saved);
    }

    @Transactional
    public CourtDto updateCourtStatus(UUID orgId, UUID courtId, UUID actorUserId, String status) {
        String normalized = status != null ? status.trim().toUpperCase() : "";
        if (!ALLOWED_STATUSES.contains(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid court status: " + status);
        }
        CourtEntities.CourtEntity court = requireCourt(orgId, courtId);
        String old = court.getStatus();
        court.setStatus(normalized);
        court.setUpdatedAt(Instant.now());
        CourtEntities.CourtEntity saved = courtRepo.saveAndFlush(court);
        auditService.record(orgId, actorUserId, "COURT_STATUS_CHANGED", "Court", courtId.toString(), "{\"from\":\"" + old + "\",\"to\":\"" + normalized + "\"}");
        return toDto(saved);
    }

    @Transactional
    public CourtAvailabilityDto addAvailability(UUID orgId, UUID courtId, CreateAvailabilityRequest req) {
        requireCourt(orgId, courtId);
        if (req == null || req.availableDate() == null || req.startTime() == null || req.endTime() == null
                || !req.endTime().isAfter(req.startTime())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Valid date, startTime, and endTime required.");
        }
        CourtEntities.CourtAvailabilityEntity a = new CourtEntities.CourtAvailabilityEntity();
        a.setCourtId(courtId);
        a.setAvailableDate(req.availableDate());
        a.setStartTime(req.startTime());
        a.setEndTime(req.endTime());
        a.setNotes(req.notes());
        CourtEntities.CourtAvailabilityEntity saved = availabilityRepo.saveAndFlush(a);
        return new CourtAvailabilityDto(saved.getId(), saved.getCourtId(), saved.getAvailableDate(), saved.getStartTime(), saved.getEndTime(), saved.getNotes());
    }

    @Transactional(readOnly = true)
    public List<CourtBlockDto> listBlocks(UUID orgId) {
        return blockRepo.findByOrganizationIdOrderByBlockStartAsc(orgId).stream()
                .map(b -> new CourtBlockDto(b.getId(), b.getCourtId(), b.getTournamentId(), b.getTitle(), b.getBlockType(), b.getBlockStart(), b.getBlockEnd()))
                .toList();
    }

    @Transactional
    public CourtBlockDto addBlock(UUID orgId, UUID courtId, UUID actorUserId, CreateBlockRequest req) {
        requireCourt(orgId, courtId);
        if (req == null || req.title() == null || req.title().isBlank()
                || req.blockStart() == null || req.blockEnd() == null || !req.blockEnd().isAfter(req.blockStart())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Valid block title, start, and end are required.");
        }
        CourtEntities.CourtBlockEntity b = new CourtEntities.CourtBlockEntity();
        b.setOrganizationId(orgId);
        b.setCourtId(courtId);
        b.setTournamentId(req.tournamentId());
        b.setTitle(req.title().trim());
        b.setBlockType(req.blockType() != null && !req.blockType().isBlank() ? req.blockType().trim().toUpperCase() : "BREAK");
        b.setBlockStart(req.blockStart());
        b.setBlockEnd(req.blockEnd());
        CourtEntities.CourtBlockEntity saved = blockRepo.saveAndFlush(b);
        auditService.record(orgId, actorUserId, "COURT_BLOCK_CREATED", "Court", courtId.toString(), "{\"title\":\"" + saved.getTitle() + "\"}");
        return new CourtBlockDto(saved.getId(), saved.getCourtId(), saved.getTournamentId(), saved.getTitle(), saved.getBlockType(), saved.getBlockStart(), saved.getBlockEnd());
    }

    @Transactional(readOnly = true)
    public CourtEntities.CourtEntity requireCourt(UUID orgId, UUID courtId) {
        return courtRepo.findByIdAndOrganizationId(courtId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Court not found."));
    }

    @Transactional(readOnly = true)
    public List<CourtBlockDto> findOverlappingBlocks(UUID courtId, Instant start, Instant end) {
        return blockRepo.findByCourtIdAndBlockEndAfterAndBlockStartBefore(courtId, start, end).stream()
                .map(b -> new CourtBlockDto(b.getId(), b.getCourtId(), b.getTournamentId(), b.getTitle(), b.getBlockType(), b.getBlockStart(), b.getBlockEnd()))
                .toList();
    }

    private CourtDto toDto(CourtEntities.CourtEntity c) {
        return new CourtDto(c.getId(), c.getVenueId(), c.getName(), c.getCourtNumber(), c.getHallName(), c.getCourtType(), c.getStatus());
    }
}
