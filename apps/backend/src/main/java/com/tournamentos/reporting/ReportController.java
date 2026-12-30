package com.tournamentos.reporting;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/reports")
@Tag(name = "Reports", description = "Asynchronous PDF, Excel (XLSX) and formula-safe CSV export jobs")
public class ReportController {

    private final ReportGeneratorService reportService;

    public ReportController(ReportGeneratorService reportService) {
        this.reportService = reportService;
    }

    @GetMapping
    @Operation(summary = "List organization report jobs")
    public List<ReportGeneratorService.ReportJobDto> list(
            @PathVariable UUID orgId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return reportService.listJobs(orgId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(summary = "Queue async report export job (PDF, XLSX, CSV)")
    public ReportGeneratorService.ReportJobDto enqueue(
            @PathVariable UUID orgId,
            @RequestBody ReportGeneratorService.CreateReportRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return reportService.enqueueReport(orgId, principal.userId(), request);
    }

    @GetMapping("/{jobId}")
    @Operation(summary = "Get report job status & summary metadata")
    public ReportGeneratorService.ReportJobDto getJob(
            @PathVariable UUID orgId,
            @PathVariable UUID jobId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return reportService.getJob(orgId, jobId);
    }

    @GetMapping("/{jobId}/download")
    @Operation(summary = "Download completed report artifact scoped strictly to organization")
    public ResponseEntity<byte[]> download(
            @PathVariable UUID orgId,
            @PathVariable UUID jobId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        var payload = reportService.downloadJob(orgId, jobId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + payload.fileName() + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.bytes());
    }

    @GetMapping("/player-tournament-summary/export")
    @Operation(summary = "Directly download formatted Player Tournament Summary in PDF, XLSX, or CSV")
    public ResponseEntity<byte[]> exportPlayerTournamentSummary(
            @PathVariable UUID orgId,
            @RequestParam(name = "tournamentId", required = false) UUID tournamentId,
            @RequestParam(name = "format", defaultValue = "pdf") String format,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        var payload = reportService.exportImmediate(orgId, tournamentId, "PLAYER_TOURNAMENT_SUMMARY", format);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + payload.fileName() + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.bytes());
    }

    private void requireTenant(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Organization access denied.");
        }
    }
}
