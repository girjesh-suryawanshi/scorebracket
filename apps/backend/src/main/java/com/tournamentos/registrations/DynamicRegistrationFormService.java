package com.tournamentos.registrations;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tournamentos.audit.AuditService;
import com.tournamentos.shared.PublicFileAssetHelper;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class DynamicRegistrationFormService {

    public static final Set<String> SUPPORTED_FIELD_TYPES = Set.of(
            "TEXT", "NUMBER", "EMAIL", "PHONE", "DROPDOWN", "RADIO", "CHECKBOX", "DATE", "TEXTAREA", "FILE", "IMAGE"
    );

    private static final Pattern FIELD_KEY_PATTERN = Pattern.compile("^[a-z0-9_]{2,64}$");

    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;
    private final PublicFileAssetHelper fileAssetHelper;
    private final AuditService auditService;

    public DynamicRegistrationFormService(
            JdbcTemplate jdbcTemplate,
            ObjectMapper objectMapper,
            PublicFileAssetHelper fileAssetHelper,
            AuditService auditService
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
        this.fileAssetHelper = fileAssetHelper;
        this.auditService = auditService;
    }

    public record FormFieldDto(
            UUID id,
            UUID organizationId,
            UUID tournamentId,
            UUID categoryId,
            String fieldKey,
            String label,
            String fieldType,
            String placeholder,
            String helpText,
            boolean required,
            String optionsJson,
            String validationJson,
            int sortOrder,
            boolean active,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record UpsertFormFieldRequest(
            UUID categoryId,
            @Size(max = 64) String fieldKey,
            @NotBlank @Size(max = 140) String label,
            @NotBlank @Size(max = 24) String fieldType,
            @Size(max = 180) String placeholder,
            @Size(max = 255) String helpText,
            boolean required,
            String optionsJson,
            String validationJson,
            Integer sortOrder,
            Boolean active
    ) {}

    public record ReorderFieldsRequest(
            UUID categoryId,
            List<UUID> fieldIds
    ) {}

    public record CustomValueInput(
            String fieldKey,
            String valueText,
            UUID fileAssetId
    ) {}

    public record SubmittedCustomValueDto(
            UUID fieldId,
            String fieldKey,
            String fieldLabel,
            String valueText,
            UUID fileAssetId
    ) {}

    @Transactional(readOnly = true)
    public List<FormFieldDto> listFields(UUID orgId, UUID tournamentId, UUID categoryId, boolean includeInactive) {
        requireTournamentOwned(orgId, tournamentId);
        List<Object> params = new ArrayList<>();
        StringBuilder sql = new StringBuilder("""
                SELECT id, organization_id, tournament_id, category_id, field_key, label, field_type,
                       placeholder, help_text, is_required, options_json, validation_json,
                       sort_order, is_active, created_at, updated_at
                FROM registration_form_fields
                WHERE organization_id = ? AND tournament_id = ?
                """);
        params.add(orgId);
        params.add(tournamentId);
        if (categoryId != null) {
            sql.append(" AND (category_id IS NULL OR category_id = ?)");
            params.add(categoryId);
        }
        if (!includeInactive) {
            sql.append(" AND is_active = TRUE");
        }
        sql.append(" ORDER BY sort_order ASC, created_at ASC");
        return jdbcTemplate.query(sql.toString(), (rs, i) -> mapFieldRow(rs), params.toArray());
    }

    /**
     * Resolves effective active registration fields for a tournament and optional category.
     * Category-level fields with the same fieldKey override tournament-level defaults.
     */
    @Transactional(readOnly = true)
    public List<FormFieldDto> getEffectiveFields(UUID orgId, UUID tournamentId, UUID categoryId) {
        List<FormFieldDto> raw = listFields(orgId, tournamentId, categoryId, false);
        Map<String, FormFieldDto> byKey = new LinkedHashMap<>();
        for (FormFieldDto field : raw) {
            if (field.categoryId() == null) {
                byKey.put(field.fieldKey().toLowerCase(Locale.ROOT), field);
            }
        }
        for (FormFieldDto field : raw) {
            if (categoryId != null && categoryId.equals(field.categoryId())) {
                byKey.put(field.fieldKey().toLowerCase(Locale.ROOT), field);
            }
        }
        return byKey.values().stream()
                .sorted((a, b) -> Integer.compare(a.sortOrder(), b.sortOrder()))
                .toList();
    }

    @Transactional
    public FormFieldDto createField(UUID orgId, UUID tournamentId, UUID actorUserId, UpsertFormFieldRequest req) {
        requireTournamentOwned(orgId, tournamentId);
        if (req.categoryId() != null) {
            requireCategoryInTournament(tournamentId, req.categoryId());
        }
        String fieldType = normalizeFieldType(req.fieldType());
        String key = normalizeFieldKey(req.fieldKey(), req.label());
        validateOptionsForType(fieldType, req.optionsJson());
        validateValidationJson(req.validationJson());

        Integer existing = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*) FROM registration_form_fields
                WHERE tournament_id = ?
                  AND COALESCE(category_id, '00000000-0000-0000-0000-000000000000'::uuid)
                      = COALESCE(?::uuid, '00000000-0000-0000-0000-000000000000'::uuid)
                  AND LOWER(field_key) = LOWER(?)
                """,
                Integer.class,
                tournamentId, req.categoryId() != null ? req.categoryId().toString() : null, key
        );
        if (existing != null && existing > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Field key already exists in this form scope: " + key);
        }

        int sortOrder = req.sortOrder() != null ? req.sortOrder() : nextSortOrder(tournamentId);
        UUID id = UUID.randomUUID();
        boolean active = req.active() == null || req.active();
        jdbcTemplate.update(
                """
                INSERT INTO registration_form_fields (
                    id, organization_id, tournament_id, category_id, field_key, label, field_type,
                    placeholder, help_text, is_required, options_json, validation_json, sort_order, is_active, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
                """,
                id, orgId, tournamentId, req.categoryId(), key, req.label().trim(), fieldType,
                trimOrNull(req.placeholder()), trimOrNull(req.helpText()), req.required(),
                trimOrNull(req.optionsJson()), trimOrNull(req.validationJson()), sortOrder, active
        );
        auditService.record(orgId, actorUserId, "REG_FORM_FIELD_CREATED", "TOURNAMENT", tournamentId.toString(), null);
        return getFieldById(orgId, tournamentId, id);
    }

    @Transactional
    public FormFieldDto updateField(UUID orgId, UUID tournamentId, UUID fieldId, UUID actorUserId, UpsertFormFieldRequest req) {
        FormFieldDto current = getFieldById(orgId, tournamentId, fieldId);
        if (req.categoryId() != null) {
            requireCategoryInTournament(tournamentId, req.categoryId());
        }
        String fieldType = normalizeFieldType(req.fieldType());
        String key = req.fieldKey() == null || req.fieldKey().isBlank()
                ? current.fieldKey()
                : normalizeFieldKey(req.fieldKey(), req.label());
        validateOptionsForType(fieldType, req.optionsJson());
        validateValidationJson(req.validationJson());

        Integer dupCount = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*) FROM registration_form_fields
                WHERE tournament_id = ?
                  AND id <> ?
                  AND COALESCE(category_id, '00000000-0000-0000-0000-000000000000'::uuid)
                      = COALESCE(?::uuid, '00000000-0000-0000-0000-000000000000'::uuid)
                  AND LOWER(field_key) = LOWER(?)
                """,
                Integer.class,
                tournamentId, fieldId, req.categoryId() != null ? req.categoryId().toString() : null, key
        );
        if (dupCount != null && dupCount > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Field key already exists in this form scope: " + key);
        }

        jdbcTemplate.update(
                """
                UPDATE registration_form_fields
                SET category_id = ?, field_key = ?, label = ?, field_type = ?, placeholder = ?,
                    help_text = ?, is_required = ?, options_json = ?, validation_json = ?,
                    sort_order = ?, is_active = ?, updated_at = NOW()
                WHERE id = ? AND organization_id = ? AND tournament_id = ?
                """,
                req.categoryId(), key, req.label().trim(), fieldType, trimOrNull(req.placeholder()),
                trimOrNull(req.helpText()), req.required(), trimOrNull(req.optionsJson()),
                trimOrNull(req.validationJson()),
                req.sortOrder() != null ? req.sortOrder() : current.sortOrder(),
                req.active() != null ? req.active() : current.active(),
                fieldId, orgId, tournamentId
        );
        auditService.record(orgId, actorUserId, "REG_FORM_FIELD_UPDATED", "TOURNAMENT", tournamentId.toString(), null);
        return getFieldById(orgId, tournamentId, fieldId);
    }

    @Transactional
    public void deleteField(UUID orgId, UUID tournamentId, UUID fieldId, UUID actorUserId) {
        getFieldById(orgId, tournamentId, fieldId);
        jdbcTemplate.update(
                "DELETE FROM registration_form_fields WHERE id = ? AND organization_id = ? AND tournament_id = ?",
                fieldId, orgId, tournamentId
        );
        auditService.record(orgId, actorUserId, "REG_FORM_FIELD_DELETED", "TOURNAMENT", tournamentId.toString(), null);
    }

    @Transactional
    public List<FormFieldDto> reorderFields(UUID orgId, UUID tournamentId, UUID actorUserId, ReorderFieldsRequest req) {
        requireTournamentOwned(orgId, tournamentId);
        if (req == null || req.fieldIds() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "fieldIds list is required.");
        }
        int order = 10;
        for (UUID fieldId : req.fieldIds()) {
            jdbcTemplate.update(
                    "UPDATE registration_form_fields SET sort_order = ?, updated_at = NOW() WHERE id = ? AND organization_id = ? AND tournament_id = ?",
                    order, fieldId, orgId, tournamentId
            );
            order += 10;
        }
        auditService.record(orgId, actorUserId, "REG_FORM_FIELDS_REORDERED", "TOURNAMENT", tournamentId.toString(), null);
        return listFields(orgId, tournamentId, req.categoryId(), true);
    }

    @Transactional
    public PublicFileAssetHelper.UploadedAssetDto uploadFieldFile(
            UUID orgId,
            UUID tournamentId,
            Integer maxFileMb,
            String originalFilename,
            String mimeType,
            byte[] content
    ) {
        requireTournamentOwned(orgId, tournamentId);
        return fileAssetHelper.storeUpload(orgId, "REGISTRATION_CUSTOM_FILE", tournamentId, originalFilename, mimeType, content, maxFileMb);
    }

    @Transactional(readOnly = true)
    public PublicFileAssetHelper.LoadedFileDto loadUploadedFile(UUID orgId, UUID assetId) {
        return fileAssetHelper.loadOwnedAsset(orgId, assetId);
    }

    /**
     * Validates submitted dynamic form values against active fields for the tournament/category
     * and persists them in registration_custom_values.
     */
    @Transactional
    public void validateAndSaveSubmission(
            UUID orgId,
            UUID tournamentId,
            UUID categoryId,
            UUID registrationId,
            UUID playerId,
            List<CustomValueInput> submittedValues
    ) {
        List<FormFieldDto> effectiveFields = getEffectiveFields(orgId, tournamentId, categoryId);
        if (effectiveFields.isEmpty()) {
            return;
        }
        Map<String, CustomValueInput> inputByKey = new HashMap<>();
        if (submittedValues != null) {
            for (CustomValueInput input : submittedValues) {
                if (input != null && input.fieldKey() != null && !input.fieldKey().isBlank()) {
                    inputByKey.put(input.fieldKey().trim().toLowerCase(Locale.ROOT), input);
                }
            }
        }

        for (FormFieldDto field : effectiveFields) {
            String lookupKey = field.fieldKey().toLowerCase(Locale.ROOT);
            CustomValueInput raw = inputByKey.get(lookupKey);
            String val = raw != null && raw.valueText() != null ? raw.valueText().trim() : null;
            UUID fileAssetId = raw != null ? raw.fileAssetId() : null;

            boolean hasValue = "FILE".equals(field.fieldType()) || "IMAGE".equals(field.fieldType())
                    ? fileAssetId != null
                    : (val != null && !val.isEmpty());

            if (field.required() && !hasValue) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Required registration field missing: " + field.label());
            }
            if (!hasValue) {
                continue;
            }

            String storedValue = validateSingleFieldValue(orgId, field, val, fileAssetId);
            jdbcTemplate.update(
                    """
                    INSERT INTO registration_custom_values (
                        id, organization_id, tournament_id, registration_id, player_id,
                        field_id, field_key, field_label, value_text, file_asset_id, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
                    """,
                    UUID.randomUUID(), orgId, tournamentId, registrationId, playerId,
                    field.id(), field.fieldKey(), field.label(), storedValue, fileAssetId
            );

            if (fileAssetId != null && playerId != null
                    && ("FILE".equals(field.fieldType()) || "IMAGE".equals(field.fieldType()))
                    && (lookupKey.contains("photo") || field.label().toLowerCase(Locale.ROOT).contains("photo"))) {
                jdbcTemplate.update(
                        "UPDATE players SET photo_asset_id = ?, updated_at = NOW() WHERE id = ? AND organization_id = ?",
                        fileAssetId, playerId, orgId
                );
            }
        }
    }

    /**
     * Persists optional partner-specific custom attributes (e.g. Employee Number, Designation, Place of Posting)
     * in registration_custom_values with distinct partner_* keys so they never collide with Player 1 values.
     */
    @Transactional
    public void savePartnerSubmission(
            UUID orgId,
            UUID tournamentId,
            UUID categoryId,
            UUID registrationId,
            UUID partnerPlayerId,
            List<CustomValueInput> submittedValues
    ) {
        if (partnerPlayerId == null || submittedValues == null || submittedValues.isEmpty()) {
            return;
        }
        Map<String, FormFieldDto> fieldByKey = new HashMap<>();
        for (FormFieldDto f : getEffectiveFields(orgId, tournamentId, categoryId)) {
            fieldByKey.put(f.fieldKey().toLowerCase(Locale.ROOT), f);
        }
        Set<String> seenKeys = new java.util.HashSet<>();
        for (CustomValueInput input : submittedValues) {
            if (input == null || input.fieldKey() == null || input.fieldKey().isBlank()) {
                continue;
            }
            String cleanKey = input.fieldKey().trim().toLowerCase(Locale.ROOT)
                    .replaceFirst("^partner_", "");
            if (!seenKeys.add(cleanKey)) {
                continue;
            }
            String val = input.valueText() != null ? input.valueText().trim() : null;
            UUID fileAssetId = input.fileAssetId();
            if ((val == null || val.isEmpty()) && fileAssetId == null) {
                continue;
            }
            FormFieldDto matched = fieldByKey.get(cleanKey);
            String storedValue = matched != null
                    ? validateSingleFieldValue(orgId, matched, val, fileAssetId)
                    : (val != null && val.length() > 1000 ? val.substring(0, 1000) : val);
            String baseLabel = matched != null ? matched.label() : defaultPartnerLabel(cleanKey);
            String partnerKey = ("partner_" + cleanKey);
            if (partnerKey.length() > 64) {
                partnerKey = partnerKey.substring(0, 64);
            }
            String partnerLabel = "Partner · " + baseLabel;
            if (partnerLabel.length() > 140) {
                partnerLabel = partnerLabel.substring(0, 140);
            }
            jdbcTemplate.update(
                    """
                    INSERT INTO registration_custom_values (
                        id, organization_id, tournament_id, registration_id, player_id,
                        field_id, field_key, field_label, value_text, file_asset_id, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
                    """,
                    UUID.randomUUID(), orgId, tournamentId, registrationId, partnerPlayerId,
                    matched != null ? matched.id() : null, partnerKey, partnerLabel, storedValue, fileAssetId
            );
        }
    }

    private String defaultPartnerLabel(String key) {
        return switch (key) {
            case "employee_number" -> "Employee Number / ID";
            case "designation" -> "Designation";
            case "place_of_posting" -> "Place of Posting";
            case "department_name" -> "Department Name";
            default -> {
                String words = key.replace('_', ' ').trim();
                yield words.isEmpty() ? "Attribute" : Character.toUpperCase(words.charAt(0)) + words.substring(1);
            }
        };
    }

    @Transactional(readOnly = true)
    public Map<UUID, List<SubmittedCustomValueDto>> loadValuesByRegistrationIds(UUID orgId, UUID tournamentId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                """
                SELECT registration_id, field_id, field_key, field_label, value_text, file_asset_id
                FROM registration_custom_values
                WHERE organization_id = ? AND tournament_id = ?
                ORDER BY created_at ASC
                """,
                orgId, tournamentId
        );
        Map<UUID, List<SubmittedCustomValueDto>> result = new HashMap<>();
        for (Map<String, Object> row : rows) {
            UUID regId = (UUID) row.get("registration_id");
            result.computeIfAbsent(regId, k -> new ArrayList<>()).add(new SubmittedCustomValueDto(
                    (UUID) row.get("field_id"),
                    String.valueOf(row.get("field_key")),
                    String.valueOf(row.get("field_label")),
                    row.get("value_text") != null ? String.valueOf(row.get("value_text")) : null,
                    (UUID) row.get("file_asset_id")
            ));
        }
        return result;
    }

    @Transactional(readOnly = true)
    public byte[] exportRegistrations(
            UUID orgId,
            UUID tournamentId,
            String status,
            UUID categoryId,
            String query,
            String format
    ) {
        requireTournamentOwned(orgId, tournamentId);
        List<FormFieldDto> formFields = listFields(orgId, tournamentId, categoryId, true);
        Map<String, String> dynamicColumns = new LinkedHashMap<>();
        for (FormFieldDto f : formFields) {
            dynamicColumns.putIfAbsent(f.fieldKey(), f.label());
        }

        List<Map<String, Object>> regRows = jdbcTemplate.queryForList(
                """
                SELECT r.id AS registration_id, r.registration_code, r.entry_type, r.status, r.payment_status, r.created_at,
                       c.name AS category_name, c.discipline, c.entry_fee_minor, c.currency,
                       p.full_name, p.email, p.phone, p.gender, p.date_of_birth, p.club_name, p.city
                FROM registrations r
                JOIN tournament_categories c ON c.id = r.category_id
                LEFT JOIN registration_participants rp ON rp.registration_id = r.id
                LEFT JOIN players p ON p.id = rp.player_id
                WHERE r.organization_id = ? AND r.tournament_id = ?
                  AND (? = '' OR ? = 'ALL' OR r.status = ?)
                  AND (?::uuid IS NULL OR r.category_id = ?::uuid)
                ORDER BY r.created_at DESC, rp.created_at ASC
                """,
                orgId, tournamentId,
                status == null ? "" : status.trim().toUpperCase(Locale.ROOT),
                status == null ? "" : status.trim().toUpperCase(Locale.ROOT),
                status == null ? "" : status.trim().toUpperCase(Locale.ROOT),
                categoryId != null ? categoryId.toString() : null,
                categoryId != null ? categoryId.toString() : null
        );

        Map<UUID, List<SubmittedCustomValueDto>> customByReg = loadValuesByRegistrationIds(orgId, tournamentId);
        for (List<SubmittedCustomValueDto> vals : customByReg.values()) {
            for (SubmittedCustomValueDto v : vals) {
                dynamicColumns.putIfAbsent(v.fieldKey(), v.fieldLabel());
            }
        }

        // Group participants cleanly into one row per registration (supporting singles & doubles pair names)
        Map<UUID, Map<String, Object>> mergedRows = new LinkedHashMap<>();
        for (Map<String, Object> row : regRows) {
            UUID regId = (UUID) row.get("registration_id");
            Map<String, Object> existing = mergedRows.get(regId);
            if (existing == null) {
                mergedRows.put(regId, new HashMap<>(row));
            } else {
                String pName = row.get("full_name") != null ? String.valueOf(row.get("full_name")) : null;
                if (pName != null && !pName.isBlank()) {
                    existing.put("full_name", existing.get("full_name") + " / " + pName);
                }
            }
        }

        String qLower = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        List<Map<String, Object>> filtered = new ArrayList<>();
        for (Map<String, Object> row : mergedRows.values()) {
            UUID regId = (UUID) row.get("registration_id");
            List<SubmittedCustomValueDto> vals = customByReg.getOrDefault(regId, List.of());
            if (!qLower.isEmpty() && !matchesSearch(row, vals, qLower)) {
                continue;
            }
            filtered.add(row);
        }

        List<String> headers = new ArrayList<>(List.of(
                "Registration Code", "Participant(s)", "Email", "Phone", "Gender", "DOB",
                "Category", "Entry Type", "Status", "Payment Status", "Fee", "Club", "City", "Submitted At"
        ));
        List<String> dynamicKeys = new ArrayList<>(dynamicColumns.keySet());
        for (String key : dynamicKeys) {
            headers.add(dynamicColumns.get(key));
        }

        List<List<String>> dataRows = new ArrayList<>();
        for (Map<String, Object> row : filtered) {
            UUID regId = (UUID) row.get("registration_id");
            Map<String, String> valMap = new HashMap<>();
            for (SubmittedCustomValueDto v : customByReg.getOrDefault(regId, List.of())) {
                String displayVal = v.valueText() != null && !v.valueText().isBlank()
                        ? v.valueText()
                        : (v.fileAssetId() != null ? "Uploaded File (" + v.fileAssetId() + ")" : "");
                valMap.put(v.fieldKey(), displayVal);
            }
            long feeMinor = row.get("entry_fee_minor") != null ? ((Number) row.get("entry_fee_minor")).longValue() : 0L;
            String feeDisplay = feeMinor == 0 ? "Free"
                    : String.format(Locale.ROOT, "%.2f %s", feeMinor / 100.0, String.valueOf(row.get("currency")));

            List<String> line = new ArrayList<>(List.of(
                    str(row.get("registration_code")),
                    str(row.get("full_name")),
                    str(row.get("email")),
                    str(row.get("phone")),
                    str(row.get("gender")),
                    str(row.get("date_of_birth")),
                    str(row.get("category_name")),
                    str(row.get("entry_type")),
                    str(row.get("status")),
                    str(row.get("payment_status")),
                    feeDisplay,
                    str(row.get("club_name")),
                    str(row.get("city")),
                    str(row.get("created_at"))
            ));
            for (String key : dynamicKeys) {
                line.add(valMap.getOrDefault(key, ""));
            }
            dataRows.add(line);
        }

        if ("CSV".equalsIgnoreCase(format)) {
            return renderCsv(headers, dataRows);
        }
        return renderXlsx(headers, dataRows);
    }

    private boolean matchesSearch(Map<String, Object> row, List<SubmittedCustomValueDto> vals, String qLower) {
        for (String col : List.of("registration_code", "full_name", "email", "phone", "category_name", "club_name", "city", "status")) {
            Object v = row.get(col);
            if (v != null && v.toString().toLowerCase(Locale.ROOT).contains(qLower)) {
                return true;
            }
        }
        for (SubmittedCustomValueDto val : vals) {
            if (val.valueText() != null && val.valueText().toLowerCase(Locale.ROOT).contains(qLower)) {
                return true;
            }
        }
        return false;
    }

    private byte[] renderCsv(List<String> headers, List<List<String>> rows) {
        StringBuilder sb = new StringBuilder();
        appendCsvLine(sb, headers);
        for (List<String> row : rows) {
            appendCsvLine(sb, row);
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private void appendCsvLine(StringBuilder sb, List<String> cells) {
        for (int i = 0; i < cells.size(); i++) {
            if (i > 0) {
                sb.append(',');
            }
            sb.append('"').append(escapeCsvFormulaAndQuotes(cells.get(i))).append('"');
        }
        sb.append("\r\n");
    }

    private String escapeCsvFormulaAndQuotes(String raw) {
        String safe = raw == null ? "" : raw;
        if (!safe.isEmpty()) {
            char first = safe.charAt(0);
            if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r') {
                safe = "'" + safe;
            }
        }
        return safe.replace("\"", "\"\"");
    }

    private byte[] renderXlsx(List<String> headers, List<List<String>> rows) {
        try (XSSFWorkbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet("Registrations");
            CellStyle headerStyle = wb.createCellStyle();
            headerStyle.setFillForegroundColor(IndexedColors.DARK_BLUE.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            Font headerFont = wb.createFont();
            headerFont.setBold(true);
            headerFont.setColor(IndexedColors.WHITE.getIndex());
            headerStyle.setFont(headerFont);

            Row headerRow = sheet.createRow(0);
            for (int c = 0; c < headers.size(); c++) {
                Cell cell = headerRow.createCell(c);
                cell.setCellValue(headers.get(c));
                cell.setCellStyle(headerStyle);
            }

            for (int r = 0; r < rows.size(); r++) {
                Row dataRow = sheet.createRow(r + 1);
                List<String> cells = rows.get(r);
                for (int c = 0; c < cells.size(); c++) {
                    dataRow.createCell(c).setCellValue(cells.get(c));
                }
            }
            for (int c = 0; c < headers.size(); c++) {
                sheet.autoSizeColumn(c);
                sheet.setColumnWidth(c, Math.min(sheet.getColumnWidth(c) + 512, 12000));
            }
            wb.write(out);
            return out.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to generate XLSX export", ex);
        }
    }

    public void verifyCustomEligibilityRules(String gender, LocalDate dateOfBirth, String eligibilityRulesJson) {
        verifyCustomEligibilityRules(gender, dateOfBirth, eligibilityRulesJson, false);
    }

    public void verifyCustomEligibilityRules(String gender, LocalDate dateOfBirth, String eligibilityRulesJson, boolean bypassAgeCriteria) {
        if (eligibilityRulesJson == null || eligibilityRulesJson.isBlank()) {
            return;
        }
        Map<String, Object> rules;
        try {
            rules = objectMapper.readValue(eligibilityRulesJson, new TypeReference<>() {});
        } catch (Exception ex) {
            return;
        }
        if (rules.get("allowedGenders") instanceof List<?> genders && !genders.isEmpty()) {
            String normalizedGender = gender == null ? "" : gender.trim().toUpperCase(Locale.ROOT);
            boolean matched = genders.stream()
                    .filter(g -> g != null)
                    .map(g -> g.toString().trim().toUpperCase(Locale.ROOT))
                    .anyMatch(g -> g.equals(normalizedGender) || "OPEN".equals(g) || "MIXED".equals(g));
            if (!matched) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Player gender does not meet category eligibility criteria.");
            }
        }
        if (!bypassAgeCriteria && rules.get("minAge") instanceof Number minAge) {
            if (dateOfBirth == null) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Date of birth is required for this category's minimum age requirement (" + minAge.intValue() + "+).");
            }
            int age = java.time.Period.between(dateOfBirth, LocalDate.now()).getYears();
            if (age < minAge.intValue()) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Player age (" + age + ") is below category minimum age (" + minAge.intValue() + ").");
            }
        }
        if (!bypassAgeCriteria && rules.get("maxAge") instanceof Number maxAge) {
            if (dateOfBirth == null) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Date of birth is required for this category's maximum age requirement (<= " + maxAge.intValue() + ").");
            }
            int age = java.time.Period.between(dateOfBirth, LocalDate.now()).getYears();
            if (age > maxAge.intValue()) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Player age (" + age + ") exceeds category maximum age (" + maxAge.intValue() + ").");
            }
        }
    }

    private String validateSingleFieldValue(UUID orgId, FormFieldDto field, String val, UUID fileAssetId) {
        Map<String, Object> rules = parseValidationMap(field.validationJson());
        switch (field.fieldType()) {
            case "FILE", "IMAGE" -> {
                if (fileAssetId == null || !fileAssetHelper.assetExistsForOrg(orgId, fileAssetId)) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Uploaded file not found for field: " + field.label());
                }
                return val != null ? val : "Uploaded file";
            }
            case "EMAIL" -> {
                if (!val.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter a valid email address for " + field.label());
                }
                return val.toLowerCase(Locale.ROOT);
            }
            case "PHONE" -> {
                String digits = val.replaceAll("[^0-9]", "");
                if (digits.length() < 7 || digits.length() > 15) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter a valid mobile number (7-15 digits) for " + field.label());
                }
                return val;
            }
            case "NUMBER" -> {
                BigDecimal num;
                try {
                    num = new BigDecimal(val);
                } catch (NumberFormatException ex) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Field must be numeric: " + field.label());
                }
                if (rules.get("min") instanceof Number minN && num.compareTo(BigDecimal.valueOf(minN.doubleValue())) < 0) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field.label() + " must be at least " + minN);
                }
                if (rules.get("max") instanceof Number maxN && num.compareTo(BigDecimal.valueOf(maxN.doubleValue())) > 0) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field.label() + " must be at most " + maxN);
                }
                return num.stripTrailingZeros().toPlainString();
            }
            case "DROPDOWN", "RADIO" -> {
                List<String> allowed = parseOptionValues(field.optionsJson());
                if (!allowed.isEmpty() && !allowed.contains(val)) {
                    boolean supportsOther = allowed.stream().anyMatch(o -> "OTHER".equalsIgnoreCase(o.trim()));
                    if (!(supportsOther && val.toLowerCase(Locale.ROOT).startsWith("other:") && val.length() > 6)) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid selection for " + field.label());
                    }
                }
                return val;
            }
            case "CHECKBOX" -> {
                if (!"true".equalsIgnoreCase(val) && !"false".equalsIgnoreCase(val) && !"yes".equalsIgnoreCase(val) && !"no".equalsIgnoreCase(val)) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Checkbox field must be true/false: " + field.label());
                }
                boolean checked = "true".equalsIgnoreCase(val) || "yes".equalsIgnoreCase(val);
                if (field.required() && !checked) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Checkbox must be accepted: " + field.label());
                }
                return checked ? "true" : "false";
            }
            case "DATE" -> {
                try {
                    LocalDate.parse(val);
                } catch (Exception ex) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Date must be ISO YYYY-MM-DD for " + field.label());
                }
                return val;
            }
            default -> {
                if (rules.get("minLength") instanceof Number minLen && val.length() < minLen.intValue()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field.label() + " must be at least " + minLen.intValue() + " characters.");
                }
                if (rules.get("maxLength") instanceof Number maxLen && val.length() > maxLen.intValue()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field.label() + " must be at most " + maxLen.intValue() + " characters.");
                }
                if (rules.get("pattern") instanceof String pat && !pat.isBlank()) {
                    if (!Pattern.compile(pat).matcher(val).matches()) {
                        String msg = rules.get("patternMessage") instanceof String pm && !pm.isBlank()
                                ? pm
                                : ("Invalid format for " + field.label());
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, msg);
                    }
                }
                return val;
            }
        }
    }

    private void validateOptionsForType(String fieldType, String optionsJson) {
        if ("DROPDOWN".equals(fieldType) || "RADIO".equals(fieldType)) {
            List<String> options = parseOptionValues(optionsJson);
            if (options.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, fieldType + " field requires at least one option.");
            }
        }
    }

    private List<String> parseOptionValues(String optionsJson) {
        if (optionsJson == null || optionsJson.isBlank()) {
            return List.of();
        }
        try {
            List<?> rawList = objectMapper.readValue(optionsJson, new TypeReference<>() {});
            List<String> result = new ArrayList<>();
            for (Object item : rawList) {
                if (item instanceof String s && !s.isBlank()) {
                    result.add(s.trim());
                } else if (item instanceof Map<?, ?> map && map.get("value") != null) {
                    result.add(String.valueOf(map.get("value")).trim());
                }
            }
            return result;
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "optionsJson must be a valid JSON array.");
        }
    }

    private void validateValidationJson(String validationJson) {
        if (validationJson == null || validationJson.isBlank()) {
            return;
        }
        Map<String, Object> map = parseValidationMap(validationJson);
        if (map.get("pattern") instanceof String pat && !pat.isBlank()) {
            try {
                Pattern.compile(pat);
            } catch (Exception ex) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid regex pattern in validationJson.");
            }
        }
    }

    private Map<String, Object> parseValidationMap(String validationJson) {
        if (validationJson == null || validationJson.isBlank()) {
            return Map.of();
        }
        try {
            return objectMapper.readValue(validationJson, new TypeReference<>() {});
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "validationJson must be a valid JSON object.");
        }
    }

    private String normalizeFieldType(String raw) {
        String norm = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
        if (!SUPPORTED_FIELD_TYPES.contains(norm)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported field type: " + raw);
        }
        return norm;
    }

    private String normalizeFieldKey(String rawKey, String label) {
        String src = (rawKey != null && !rawKey.isBlank()) ? rawKey : label;
        String norm = src.trim().toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "_")
                .replaceAll("^_+|_+$", "");
        if (norm.length() < 2) {
            norm = "field_" + UUID.randomUUID().toString().substring(0, 6);
        }
        if (norm.length() > 64) {
            norm = norm.substring(0, 64);
        }
        if (!FIELD_KEY_PATTERN.matcher(norm).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid fieldKey: " + norm);
        }
        return norm;
    }

    private int nextSortOrder(UUID tournamentId) {
        Integer max = jdbcTemplate.queryForObject(
                "SELECT COALESCE(MAX(sort_order), 0) FROM registration_form_fields WHERE tournament_id = ?",
                Integer.class, tournamentId
        );
        return (max != null ? max : 0) + 10;
    }

    private FormFieldDto getFieldById(UUID orgId, UUID tournamentId, UUID fieldId) {
        List<FormFieldDto> rows = jdbcTemplate.query(
                """
                SELECT id, organization_id, tournament_id, category_id, field_key, label, field_type,
                       placeholder, help_text, is_required, options_json, validation_json,
                       sort_order, is_active, created_at, updated_at
                FROM registration_form_fields
                WHERE id = ? AND organization_id = ? AND tournament_id = ?
                """,
                (rs, i) -> mapFieldRow(rs),
                fieldId, orgId, tournamentId
        );
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Registration form field not found.");
        }
        return rows.get(0);
    }

    private FormFieldDto mapFieldRow(java.sql.ResultSet rs) throws java.sql.SQLException {
        Timestamp createdTs = rs.getTimestamp("created_at");
        Timestamp updatedTs = rs.getTimestamp("updated_at");
        String catStr = rs.getString("category_id");
        return new FormFieldDto(
                UUID.fromString(rs.getString("id")),
                UUID.fromString(rs.getString("organization_id")),
                UUID.fromString(rs.getString("tournament_id")),
                catStr != null ? UUID.fromString(catStr) : null,
                rs.getString("field_key"),
                rs.getString("label"),
                rs.getString("field_type"),
                rs.getString("placeholder"),
                rs.getString("help_text"),
                rs.getBoolean("is_required"),
                rs.getString("options_json"),
                rs.getString("validation_json"),
                rs.getInt("sort_order"),
                rs.getBoolean("is_active"),
                createdTs != null ? createdTs.toInstant() : Instant.now(),
                updatedTs != null ? updatedTs.toInstant() : Instant.now()
        );
    }

    private void requireTournamentOwned(UUID orgId, UUID tournamentId) {
        Integer cnt = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM tournaments WHERE id = ? AND organization_id = ?",
                Integer.class, tournamentId, orgId
        );
        if (cnt == null || cnt == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found.");
        }
    }

    private void requireCategoryInTournament(UUID tournamentId, UUID categoryId) {
        Integer cnt = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM tournament_categories WHERE id = ? AND tournament_id = ?",
                Integer.class, categoryId, tournamentId
        );
        if (cnt == null || cnt == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found in tournament.");
        }
    }

    private String trimOrNull(String v) {
        if (v == null || v.isBlank()) {
            return null;
        }
        return v.trim();
    }

    private String str(Object obj) {
        return obj == null ? "" : obj.toString();
    }
}
