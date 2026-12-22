package com.tournamentos.registrations;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/check-ins")
@Tag(name = "QR Check-In & Attendance", description = "Admin check-in QR session management, live attendance stats, manual corrections & exports")
public class CheckInController {

    private final CheckInService checkInService;

    public CheckInController(CheckInService checkInService) {
        this.checkInService = checkInService;
    }

    @GetMapping("/dashboard")
    @Operation(summary = "Get live tournament & category attendance dashboard metrics and player status list")
    public CheckInService.CheckInDashboardDto dashboard(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestParam(name = "categoryId", required = false) UUID categoryId,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "q", required = false) String q,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return checkInService.getDashboard(orgId, tournamentId, categoryId, status, q);
    }

    @GetMapping("/export")
    @Operation(summary = "Export attendance report in CSV or XLSX format")
    public ResponseEntity<byte[]> export(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestParam(name = "categoryId", required = false) UUID categoryId,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "q", required = false) String q,
            @RequestParam(name = "format", defaultValue = "xlsx") String format,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        boolean csv = "csv".equalsIgnoreCase(format);
        byte[] bytes = checkInService.exportAttendance(orgId, tournamentId, categoryId, status, q, csv ? "CSV" : "XLSX");
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(csv
                ? new MediaType("text", "csv", StandardCharsets.UTF_8)
                : MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"));
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename(csv ? "attendance-report.csv" : "attendance-report.xlsx")
                .build());
        return ResponseEntity.ok().headers(headers).body(bytes);
    }

    @GetMapping("/sessions")
    @Operation(summary = "List active QR check-in sessions (Tournament, Category, or Match)")
    public List<CheckInService.CheckInSessionDto> listSessions(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return checkInService.listSessions(orgId, tournamentId);
    }

    @PostMapping("/sessions")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Generate a secure tokenized check-in QR session")
    public CheckInService.CheckInSessionDto createSession(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestBody(required = false) CheckInService.CreateSessionRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return checkInService.createSession(orgId, tournamentId, principal.userId(), request);
    }

    @PatchMapping("/sessions/{sessionId}")
    @Operation(summary = "Configure check-in QR session validity window, status, and verification mode")
    public CheckInService.CheckInSessionDto updateSession(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID sessionId,
            @RequestBody CheckInService.UpdateSessionRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return checkInService.updateSession(orgId, tournamentId, sessionId, principal.userId(), request);
    }

    @PostMapping("/sessions/{sessionId}/regenerate")
    @Operation(summary = "Regenerate secure check-in QR token (invalidates prior token)")
    public CheckInService.CheckInSessionDto regenerateSession(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID sessionId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return checkInService.regenerateSessionToken(orgId, tournamentId, sessionId, principal.userId());
    }

    @PostMapping("/sessions/{sessionId}/revoke")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Revoke check-in QR session immediately")
    public void revokeSession(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID sessionId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        checkInService.revokeSession(orgId, tournamentId, sessionId, principal.userId());
    }

    @GetMapping(value = "/sessions/{sessionId}/qr.png", produces = MediaType.IMAGE_PNG_VALUE)
    @Operation(summary = "Render downloadable check-in QR code PNG")
    public ResponseEntity<byte[]> qrPng(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID sessionId,
            @RequestParam(name = "origin", required = false) String origin,
            HttpServletRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        String baseOrigin = (origin != null && !origin.isBlank())
                ? origin.replaceAll("/$", "")
                : (request.getScheme() + "://" + request.getServerName()
                        + ((request.getServerPort() == 80 || request.getServerPort() == 443) ? "" : ":" + request.getServerPort()));
        byte[] png = checkInService.generateSessionQrPng(orgId, tournamentId, sessionId, baseOrigin);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"checkin-qr.png\"")
                .contentType(MediaType.IMAGE_PNG)
                .body(png);
    }

    @PostMapping("/{registrationId}/correct")
    @Operation(summary = "Manually check in or undo attendance record with mandatory audit reason")
    public CheckInService.CheckInDashboardDto correctAttendance(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID registrationId,
            @RequestBody(required = false) CheckInService.CorrectAttendanceRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return checkInService.correctAttendance(orgId, tournamentId, registrationId, principal.userId(), request);
    }

    private void requireTenant(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Organization access denied.");
        }
    }

    private void requireManage(AuthenticatedPrincipal principal, UUID orgId) {
        requireTenant(principal, orgId);
        if (!principal.hasPermission("registration.manage") && !principal.hasPermission("tournament.manage")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing registration.manage or tournament.manage permission.");
        }
    }
}
