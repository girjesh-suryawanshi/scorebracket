package com.tournamentos.venues;

import com.tournamentos.audit.AuditService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class VenueService {

    private final VenueRepository venueRepo;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;

    public VenueService(VenueRepository venueRepo, AuditService auditService, JdbcTemplate jdbcTemplate) {
        this.venueRepo = venueRepo;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
    }

    public record VenueDto(
            UUID id,
            String name,
            String city,
            String addressLine,
            String country,
            String timezone,
            String facilitiesJson,
            boolean primary,
            String status,
            int courtCount,
            int activeCourtCount
    ) {}

    public record CreateVenueRequest(
            String name,
            String city,
            String addressLine,
            String country,
            String timezone,
            String facilitiesJson,
            boolean primary
    ) {}

    @Transactional(readOnly = true)
    public List<VenueDto> listVenues(UUID orgId) {
        return venueRepo.findByOrganizationIdOrderByPrimaryDescNameAsc(orgId).stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public VenueDto getVenue(UUID orgId, UUID venueId) {
        VenueEntity venue = venueRepo.findByIdAndOrganizationId(venueId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Venue not found."));
        return toDto(venue);
    }

    @Transactional
    public VenueDto createVenue(UUID orgId, UUID actorUserId, CreateVenueRequest req) {
        if (req == null || req.name() == null || req.name().isBlank() || req.city() == null || req.city().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Venue name and city are required.");
        }
        String trimmedName = req.name().trim();
        if (venueRepo.existsByOrganizationIdAndNameIgnoreCase(orgId, trimmedName)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Venue with this name already exists.");
        }
        if (req.primary()) {
            clearPrimary(orgId);
        }
        VenueEntity v = new VenueEntity();
        v.setOrganizationId(orgId);
        v.setName(trimmedName);
        v.setCity(req.city().trim());
        v.setAddressLine(req.addressLine());
        if (req.country() != null && !req.country().isBlank()) v.setCountry(req.country().trim());
        if (req.timezone() != null && !req.timezone().isBlank()) v.setTimezone(req.timezone().trim());
        v.setFacilitiesJson(req.facilitiesJson());
        v.setPrimary(req.primary() || venueRepo.findByOrganizationIdOrderByPrimaryDescNameAsc(orgId).isEmpty());
        v.setStatus("ACTIVE");
        VenueEntity saved = venueRepo.saveAndFlush(v);
        auditService.record(orgId, actorUserId, "VENUE_CREATED", "Venue", saved.getId().toString(), "{\"name\":\"" + saved.getName() + "\"}");
        return toDto(saved);
    }

    @Transactional
    public VenueDto updateVenue(UUID orgId, UUID venueId, UUID actorUserId, CreateVenueRequest req) {
        VenueEntity v = venueRepo.findByIdAndOrganizationId(venueId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Venue not found."));
        if (req.primary() && !v.isPrimary()) {
            clearPrimary(orgId);
            v.setPrimary(true);
        }
        if (req.name() != null && !req.name().isBlank()) v.setName(req.name().trim());
        if (req.city() != null && !req.city().isBlank()) v.setCity(req.city().trim());
        if (req.addressLine() != null) v.setAddressLine(req.addressLine());
        if (req.country() != null && !req.country().isBlank()) v.setCountry(req.country().trim());
        if (req.timezone() != null && !req.timezone().isBlank()) v.setTimezone(req.timezone().trim());
        if (req.facilitiesJson() != null) v.setFacilitiesJson(req.facilitiesJson());
        v.setUpdatedAt(Instant.now());
        VenueEntity saved = venueRepo.saveAndFlush(v);
        auditService.record(orgId, actorUserId, "VENUE_UPDATED", "Venue", saved.getId().toString(), "{\"name\":\"" + saved.getName() + "\"}");
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public VenueEntity requireVenue(UUID orgId, UUID venueId) {
        return venueRepo.findByIdAndOrganizationId(venueId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Venue not found."));
    }

    private void clearPrimary(UUID orgId) {
        venueRepo.findByOrganizationIdOrderByPrimaryDescNameAsc(orgId).forEach(existing -> {
            if (existing.isPrimary()) {
                existing.setPrimary(false);
                venueRepo.save(existing);
            }
        });
    }

    private VenueDto toDto(VenueEntity v) {
        Integer total = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM courts WHERE venue_id = ?", Integer.class, v.getId());
        Integer active = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM courts WHERE venue_id = ? AND status IN ('AVAILABLE', 'IN_USE')", Integer.class, v.getId());
        return new VenueDto(
                v.getId(), v.getName(), v.getCity(), v.getAddressLine(), v.getCountry(),
                v.getTimezone(), v.getFacilitiesJson(), v.isPrimary(), v.getStatus(),
                total != null ? total : 0, active != null ? active : 0
        );
    }
}
