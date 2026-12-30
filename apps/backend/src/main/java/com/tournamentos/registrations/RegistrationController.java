package com.tournamentos.registrations;

import com.tournamentos.shared.AuthenticatedPrincipal;
import com.tournamentos.shared.PublicFileAssetHelper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/registrations")
@Tag(name = "Registrations", description = "Tournament entries, capacity locking, doubles pairs, waitlist, form builder & check-ins")
public class RegistrationController {

    private final RegistrationService registrationService;
    private final DynamicRegistrationFormService dynamicFormService;
    private final RegistrationFormTemplateService templateService;
    private final RegistrationCsvImportService csvImportService;

    public RegistrationController(
            RegistrationService registrationService,
            DynamicRegistrationFormService dynamicFormService,
            RegistrationFormTemplateService templateService,
            RegistrationCsvImportService csvImportService
    ) {
        this.registrationService = registrationService;
        this.dynamicFormService = dynamicFormService;
        this.templateService = templateService;
        this.csvImportService = csvImportService;
    }

    @GetMapping
    @Operation(summary = "List registrations for a tournament")
    public List<RegistrationService.RegistrationDto> listRegistrations(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "categoryId", required = false) UUID categoryId,
            @RequestParam(name = "q", required = false) String q,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return registrationService.listForTournament(orgId, tournamentId, status, categoryId, q);
    }

    @GetMapping("/export")
    @Operation(summary = "Export filtered registrations with custom fields as CSV or XLSX")
    public ResponseEntity<byte[]> exportRegistrations(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "categoryId", required = false) UUID categoryId,
            @RequestParam(name = "q", required = false) String q,
            @RequestParam(name = "format", defaultValue = "xlsx") String format,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        boolean csv = "csv".equalsIgnoreCase(format);
        byte[] data = dynamicFormService.exportRegistrations(orgId, tournamentId, status, categoryId, q, csv ? "CSV" : "XLSX");
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(csv
                ? new MediaType("text", "csv", StandardCharsets.UTF_8)
                : MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"));
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename(csv ? "registrations.csv" : "registrations.xlsx")
                .build());
        return ResponseEntity.ok().headers(headers).body(data);
    }

    @GetMapping("/form-fields")
    @Operation(summary = "List dynamic registration form fields for a tournament or category")
    public List<DynamicRegistrationFormService.FormFieldDto> listFormFields(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestParam(name = "categoryId", required = false) UUID categoryId,
            @RequestParam(name = "includeInactive", defaultValue = "true") boolean includeInactive,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return dynamicFormService.listFields(orgId, tournamentId, categoryId, includeInactive);
    }

    @GetMapping("/form-fields/suggest-template")
    @Operation(summary = "Suggest intelligent registration form fields based on competition level & tournament type")
    public RegistrationFormTemplateService.TemplateSuggestionDto suggestTemplate(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestParam(name = "level", required = false) String level,
            @RequestParam(name = "tournamentType", required = false) String tournamentType,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return templateService.suggestForTournament(orgId, tournamentId, level, tournamentType);
    }

    @GetMapping("/form-fields/library")
    @Operation(summary = "List curated drag-and-drop registration field library presets with validation defaults")
    public List<RegistrationFormTemplateService.LibraryFieldDto> listFieldLibrary(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return templateService.getMasterFieldLibrary();
    }

    @PostMapping("/form-fields/apply-template")
    @Operation(summary = "Apply suggested registration form template (MERGE keeps custom fields; REPLACE replaces after confirmation)")
    public RegistrationFormTemplateService.ApplyTemplateResultDto applyTemplate(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestBody(required = false) RegistrationFormTemplateService.ApplyTemplateRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "tournament.manage");
        return templateService.applyTemplate(orgId, tournamentId, principal.userId(), request);
    }

    @PostMapping("/form-fields")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a custom player registration form field")
    public DynamicRegistrationFormService.FormFieldDto createFormField(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @Valid @RequestBody DynamicRegistrationFormService.UpsertFormFieldRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "tournament.manage");
        return dynamicFormService.createField(orgId, tournamentId, principal.userId(), request);
    }

    @PutMapping("/form-fields/{fieldId}")
    @Operation(summary = "Update a custom player registration form field")
    public DynamicRegistrationFormService.FormFieldDto updateFormField(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID fieldId,
            @Valid @RequestBody DynamicRegistrationFormService.UpsertFormFieldRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "tournament.manage");
        return dynamicFormService.updateField(orgId, tournamentId, fieldId, principal.userId(), request);
    }

    @DeleteMapping("/form-fields/{fieldId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a custom player registration form field")
    public void deleteFormField(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID fieldId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "tournament.manage");
        dynamicFormService.deleteField(orgId, tournamentId, fieldId, principal.userId());
    }

    @PutMapping("/form-fields/reorder")
    @Operation(summary = "Reorder custom player registration form fields")
    public List<DynamicRegistrationFormService.FormFieldDto> reorderFormFields(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestBody DynamicRegistrationFormService.ReorderFieldsRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "tournament.manage");
        return dynamicFormService.reorderFields(orgId, tournamentId, principal.userId(), request);
    }

    @PostMapping(value = "/form-fields/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload file or photo for an organizer-entered custom registration field")
    public PublicFileAssetHelper.UploadedAssetDto uploadCustomFile(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestParam("file") MultipartFile file,
            @RequestParam(name = "maxFileMb", required = false) Integer maxFileMb,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) throws IOException {
        requirePermission(principal, orgId, "registration.manage");
        return dynamicFormService.uploadFieldFile(orgId, tournamentId, maxFileMb, file.getOriginalFilename(), file.getContentType(), file.getBytes());
    }

    @GetMapping("/files/{assetId}")
    @Operation(summary = "Download uploaded registration custom file")
    public ResponseEntity<byte[]> downloadCustomFile(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID assetId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        var loaded = dynamicFormService.loadUploadedFile(orgId, assetId);
        MediaType mediaType;
        try {
            mediaType = MediaType.parseMediaType(loaded.mimeType());
        } catch (Exception ex) {
            mediaType = MediaType.APPLICATION_OCTET_STREAM;
        }
        return ResponseEntity.ok()
                .contentType(mediaType)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline().filename(loaded.filename()).build().toString())
                .body(loaded.bytes());
    }

    @GetMapping("/{registrationId}")
    @Operation(summary = "Get registration detail")
    public RegistrationService.RegistrationDto getRegistration(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID registrationId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return registrationService.getRegistration(orgId, tournamentId, registrationId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create single or doubles registration with transactional capacity lock")
    public RegistrationService.RegistrationDto createRegistration(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @Valid @RequestBody RegistrationService.CreateRegistrationRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return registrationService.register(orgId, tournamentId, principal.userId(), request);
    }

    @PostMapping("/manual-with-player")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Synchronized manual player creation & tournament enrollment matching public registration form")
    public RegistrationService.RegistrationDto createManualWithPlayer(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestBody RegistrationService.ManualPlayerEnrollmentRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return registrationService.registerManualWithPlayer(orgId, tournamentId, principal.userId(), request);
    }

    @PostMapping("/bulk-action")
    @Operation(summary = "Bulk approve or reject selected or all pending registrations with per-entry rule validation")
    public RegistrationService.BulkActionResultDto bulkAction(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestBody RegistrationService.BulkRegistrationActionRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return registrationService.bulkAction(orgId, tournamentId, principal.userId(), request);
    }

    @PostMapping("/{registrationId}/approve")
    @Operation(summary = "Approve registration and eligibility verification")
    public RegistrationService.RegistrationDto approveRegistration(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID registrationId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return registrationService.approve(orgId, tournamentId, registrationId, principal.userId());
    }

    @PostMapping("/{registrationId}/reject")
    @Operation(summary = "Reject registration and free slot")
    public RegistrationService.RegistrationDto rejectRegistration(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID registrationId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return registrationService.reject(orgId, tournamentId, registrationId, principal.userId());
    }

    @PostMapping("/{registrationId}/withdraw")
    @Operation(summary = "Withdraw registration and auto-promote next FIFO waitlist entry")
    public RegistrationService.RegistrationDto withdrawRegistration(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID registrationId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return registrationService.withdraw(orgId, tournamentId, registrationId, principal.userId());
    }

    @PutMapping("/{registrationId}/team")
    @Operation(summary = "Edit doubles/mixed-doubles team members or team name before draw publication")
    public RegistrationService.RegistrationDto updateDoublesTeam(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID registrationId,
            @Valid @RequestBody RegistrationService.UpdateDoublesTeamRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return registrationService.updateDoublesTeam(orgId, tournamentId, registrationId, principal.userId(), request);
    }

    @GetMapping("/import/template")
    @Operation(summary = "Download sample CSV template for Singles, Doubles, or Mixed Doubles registration")
    public ResponseEntity<byte[]> downloadImportTemplate(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestParam(name = "gameFormat", defaultValue = "SINGLES") String gameFormat,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        byte[] csv = csvImportService.generateTemplateCsv(gameFormat);
        String norm = gameFormat.trim().toLowerCase().replaceAll("[^a-z0-9]+", "_");
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(new MediaType("text", "csv", StandardCharsets.UTF_8));
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename("sample_" + norm + "_registrations.csv")
                .build());
        return ResponseEntity.ok().headers(headers).body(csv);
    }

    @PostMapping(value = "/import/preview", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Preview and validate CSV registrations for a category/game format")
    public RegistrationCsvImportService.CsvImportSummaryDto previewTournamentImport(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestParam("categoryId") UUID categoryId,
            @RequestParam(name = "gameFormat", required = false) String gameFormat,
            @RequestParam(name = "mappingJson", required = false) String mappingJson,
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) throws IOException {
        requirePermission(principal, orgId, "registration.manage");
        return csvImportService.previewImport(orgId, tournamentId, categoryId, gameFormat, mappingJson, file.getBytes());
    }

    @PostMapping(value = "/import/commit", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Commit validated Singles/Doubles/Mixed-Doubles CSV registrations into a category")
    public RegistrationCsvImportService.CsvImportSummaryDto commitTournamentImport(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestParam("categoryId") UUID categoryId,
            @RequestParam(name = "gameFormat", required = false) String gameFormat,
            @RequestParam(name = "mappingJson", required = false) String mappingJson,
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) throws IOException {
        requirePermission(principal, orgId, "registration.manage");
        return csvImportService.commitImport(orgId, tournamentId, categoryId, gameFormat, mappingJson, principal.userId(), file.getBytes());
    }

    @PostMapping("/{registrationId}/confirm-partner")
    @Operation(summary = "Confirm doubles/mixed partner partnership")
    public RegistrationService.RegistrationDto confirmPartner(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID registrationId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return registrationService.confirmPartner(orgId, tournamentId, registrationId, principal.userId());
    }

    @GetMapping("/lookup")
    @Operation(summary = "Look up registration by unique registrationCode (for QR pass scan)")
    public RegistrationService.RegistrationDto lookupByCode(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestParam("code") String code,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return registrationService.lookupByCode(orgId, tournamentId, code);
    }

    @PostMapping("/pair-partners")
    @Operation(summary = "Pair two solo doubles registrations seeking a partner into one confirmed team")
    public RegistrationService.RegistrationDto pairOpenPartners(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestBody Map<String, UUID> body,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        UUID regAId = body != null ? body.get("regAId") : null;
        UUID regBId = body != null ? body.get("regBId") : null;
        if (regAId == null || regBId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "regAId and regBId are required.");
        }
        return registrationService.pairOpenPartners(orgId, tournamentId, regAId, regBId, principal.userId());
    }

    @GetMapping("/withdrawal-requests")
    @Operation(summary = "List player withdrawal/refund requests")
    public List<RegistrationService.WithdrawalRequestDto> listWithdrawalRequests(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return registrationService.listWithdrawalRequests(orgId, tournamentId);
    }

    @PostMapping("/withdrawal-requests/{requestId}/review")
    @Operation(summary = "Approve or dismiss a player withdrawal request")
    public RegistrationService.WithdrawalRequestDto reviewWithdrawalRequest(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID requestId,
            @RequestParam(name = "approve", defaultValue = "true") boolean approve,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return registrationService.reviewWithdrawalRequest(orgId, tournamentId, requestId, approve, principal.userId());
    }

    @PostMapping("/check-in-by-code")
    @Operation(summary = "Check in approved registration directly from scanned QR code")
    public RegistrationService.RegistrationDto checkInByCode(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return registrationService.checkInByCode(
                orgId, tournamentId, body != null ? body.get("registrationCode") : null,
                principal.userId(), body != null ? body.get("notes") : "QR Desk Scan");
    }

    @PostMapping("/{registrationId}/check-in")
    @Operation(summary = "Check in approved registration at venue desk")
    public RegistrationService.RegistrationDto checkInRegistration(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID registrationId,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return registrationService.checkIn(orgId, tournamentId, registrationId, principal.userId(),
                body != null ? body.get("notes") : null);
    }

    private void requireTenantMembership(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied for organization.");
        }
    }

    private void requirePermission(AuthenticatedPrincipal principal, UUID orgId, String permission) {
        requireTenantMembership(principal, orgId);
        if (!principal.hasPermission(permission)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing permission: " + permission);
        }
    }
}
