package com.tournamentos.registrations;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tournamentos.audit.AuditService;
import com.tournamentos.players.PlayerService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.Period;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class RegistrationCsvImportService {

    private static final int MAX_BYTES = 2 * 1024 * 1024;
    private static final int MAX_ROWS = 500;

    private final JdbcTemplate jdbcTemplate;
    private final PlayerService playerService;
    private final RegistrationService registrationService;
    private final TournamentRegistrationRuleService ruleService;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;

    public RegistrationCsvImportService(
            JdbcTemplate jdbcTemplate,
            PlayerService playerService,
            RegistrationService registrationService,
            TournamentRegistrationRuleService ruleService,
            AuditService auditService,
            ObjectMapper objectMapper
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.playerService = playerService;
        this.registrationService = registrationService;
        this.ruleService = ruleService;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
    }

    public record CsvImportRowDto(
            int rowNumber,
            String teamName,
            String player1Name,
            String player1Email,
            String player1Gender,
            String player2Name,
            String player2Email,
            String player2Gender,
            String clubName,
            String status,
            String message
    ) {}

    public record CsvImportSummaryDto(
            String gameFormat,
            UUID categoryId,
            String categoryName,
            int totalRecords,
            int validRecords,
            int invalidRecords,
            int duplicateRecords,
            int importedRecords,
            int skippedRecords,
            List<String> headers,
            Map<String, String> detectedMapping,
            List<CsvImportRowDto> rows,
            String errorReportCsv
    ) {}

    public byte[] generateTemplateCsv(String requestedFormat) {
        String fmt = requestedFormat == null ? "SINGLES" : requestedFormat.trim().toUpperCase(Locale.ROOT);
        StringBuilder sb = new StringBuilder();
        if ("MIXED_DOUBLES".equals(fmt) || "XD".equals(fmt) || "WRXD".equals(fmt) || "WR_XD".equals(fmt)) {
            sb.append("team_name,player1_name,player1_email,player1_phone,player1_gender,player1_dob,player2_name,player2_email,player2_phone,player2_gender,player2_dob,club_name\n");
            sb.append("Indore Smashers,Rohan Verma,rohan.xd@club.test,+919826000001,MALE,1997-04-12,Ananya Joshi,ananya.xd@club.test,+919826000002,FEMALE,1999-09-25,City Club\n");
            sb.append("Deccan Aces,Kabir Shah,kabir.xd@club.test,+919826000003,MALE,1996-11-03,Meera Nair,meera.xd@club.test,+919826000004,FEMALE,1998-02-18,Metro Academy\n");
        } else if ("DOUBLES".equals(fmt) || "MD".equals(fmt) || "WD".equals(fmt) || "WRD".equals(fmt) || "WR_DOUBLES".equals(fmt)) {
            sb.append("team_name,player1_name,player1_email,player1_phone,player1_gender,player1_dob,player2_name,player2_email,player2_phone,player2_gender,player2_dob,club_name\n");
            sb.append("Malwa Pair,Aarav Patel,aarav.dbl@club.test,+919826000011,MALE,1998-06-10,Vikram Rathore,vikram.dbl@club.test,+919826000012,MALE,1997-08-21,Malwa Shuttlers\n");
            sb.append("Net Ninjas,Dev Tiwari,dev.dbl@club.test,+919826000013,MALE,2000-01-15,Arjun Deshmukh,arjun.dbl@club.test,+919826000014,MALE,1999-05-30,Net Ninjas Club\n");
        } else {
            sb.append("full_name,email,phone,gender,date_of_birth,club_name\n");
            sb.append("Nikhil Kapoor,nikhil@club.test,+919826000021,MALE,1995-03-19,Central Club\n");
            sb.append("Priya Kulkarni,priya@club.test,+919826000022,FEMALE,2001-07-08,Metro Academy\n");
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    @Transactional(readOnly = true)
    public CsvImportSummaryDto previewImport(
            UUID orgId,
            UUID tournamentId,
            UUID categoryId,
            String requestedFormat,
            String mappingJson,
            byte[] csvBytes
    ) {
        CategoryCtx cat = loadCategoryContext(orgId, tournamentId, categoryId, requestedFormat);
        ParsedSheet parsed = parseCsv(csvBytes, cat, mappingJson);
        List<EvaluatedRow> rows = evaluateRows(orgId, tournamentId, cat, parsed);
        return buildSummary(cat, parsed, rows, 0);
    }

    @Transactional
    public CsvImportSummaryDto commitImport(
            UUID orgId,
            UUID tournamentId,
            UUID categoryId,
            String requestedFormat,
            String mappingJson,
            UUID actorUserId,
            byte[] csvBytes
    ) {
        CategoryCtx cat = loadCategoryContext(orgId, tournamentId, categoryId, requestedFormat);
        ParsedSheet parsed = parseCsv(csvBytes, cat, mappingJson);
        List<EvaluatedRow> rows = evaluateRows(orgId, tournamentId, cat, parsed);

        int imported = 0;
        List<EvaluatedRow> finalRows = new ArrayList<>();
        for (EvaluatedRow r : rows) {
            if (!"VALID".equals(r.status)) {
                finalRows.add(new EvaluatedRow(
                        r.rowNumber, r.teamName, r.p1Name, r.p1Email, r.p1Phone, r.p1Gender, r.p1Dob,
                        r.p2Name, r.p2Email, r.p2Phone, r.p2Gender, r.p2Dob, r.clubName,
                        "VALID".equals(r.status) ? "VALID" : ("DUPLICATE".equals(r.status) ? "DUPLICATE" : r.status),
                        r.message
                ));
                continue;
            }
            try {
                UUID p1Id = resolveOrCreatePlayer(orgId, actorUserId, r.p1Name, r.p1Email, r.p1Phone, r.p1Gender, r.p1Dob, r.clubName);
                UUID p2Id = null;
                if (cat.isDoubles()) {
                    p2Id = resolveOrCreatePlayer(orgId, actorUserId, r.p2Name, r.p2Email, r.p2Phone, r.p2Gender, r.p2Dob, r.clubName);
                }
                registrationService.register(orgId, tournamentId, actorUserId, new RegistrationService.CreateRegistrationRequest(
                        cat.categoryId, p1Id, p2Id, true, null, null, false, null, r.teamName
                ));
                imported++;
                finalRows.add(new EvaluatedRow(
                        r.rowNumber, r.teamName, r.p1Name, r.p1Email, r.p1Phone, r.p1Gender, r.p1Dob,
                        r.p2Name, r.p2Email, r.p2Phone, r.p2Gender, r.p2Dob, r.clubName,
                        "IMPORTED", "Registered successfully into " + cat.categoryName
                ));
            } catch (Exception ex) {
                String msg = ex instanceof ResponseStatusException rse && rse.getReason() != null
                        ? rse.getReason()
                        : ex.getMessage();
                finalRows.add(new EvaluatedRow(
                        r.rowNumber, r.teamName, r.p1Name, r.p1Email, r.p1Phone, r.p1Gender, r.p1Dob,
                        r.p2Name, r.p2Email, r.p2Phone, r.p2Gender, r.p2Dob, r.clubName,
                        "SKIPPED", msg != null ? msg : "Unable to register row."
                ));
            }
        }
        auditService.record(orgId, actorUserId, "REGISTRATIONS_CSV_IMPORTED", "TOURNAMENT", tournamentId.toString(),
                "{\"categoryId\":\"" + cat.categoryId + "\",\"imported\":" + imported + "}");
        return buildSummary(cat, parsed, finalRows, imported);
    }

    private UUID resolveOrCreatePlayer(
            UUID orgId, UUID actorUserId,
            String name, String email, String phone, String gender, LocalDate dob, String clubName
    ) {
        if (email != null && !email.isBlank()) {
            List<UUID> existing = jdbcTemplate.queryForList(
                    "SELECT id FROM players WHERE organization_id = ? AND LOWER(email) = LOWER(?) LIMIT 1",
                    UUID.class, orgId, email.trim()
            );
            if (!existing.isEmpty()) {
                return existing.get(0);
            }
        }
        var created = playerService.create(orgId, actorUserId, new PlayerService.CreatePlayerRequest(
                name, email, phone, gender, dob, clubName, null, "India",
                null, null, null, "RIGHT", null, 0, true
        ));
        return created.id();
    }

    private CategoryCtx loadCategoryContext(UUID orgId, UUID tournamentId, UUID categoryId, String requestedFormat) {
        if (categoryId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "categoryId is required for tournament registration CSV import.");
        }
        Map<String, Object> row;
        try {
            row = jdbcTemplate.queryForMap("""
                    SELECT c.id, c.name, c.discipline, c.match_format, c.gender, c.age_group, c.max_entries,
                           (SELECT COUNT(*) FROM registrations r WHERE r.category_id = c.id AND r.status IN ('APPROVED', 'RESERVED', 'PENDING')) AS occupied
                    FROM tournament_categories c
                    JOIN tournaments t ON t.id = c.tournament_id
                    WHERE c.id = ? AND c.tournament_id = ? AND t.organization_id = ?
                    """, categoryId, tournamentId, orgId);
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found in tournament.");
        }
        String catName = String.valueOf(row.get("name"));
        String discipline = String.valueOf(row.get("discipline"));
        String matchFormat = String.valueOf(row.get("match_format"));
        String catGender = String.valueOf(row.get("gender"));
        String ageGroup = String.valueOf(row.get("age_group"));
        boolean isDoubles = "DOUBLES".equalsIgnoreCase(matchFormat);
        boolean isMixed = isDoubles && ("XD".equalsIgnoreCase(discipline)
                || "WRXD".equalsIgnoreCase(discipline)
                || "WR_XD".equalsIgnoreCase(discipline)
                || "MIXED".equalsIgnoreCase(catGender)
                || catName.toLowerCase(Locale.ROOT).contains("mixed")
                || "MIXED_DOUBLES".equalsIgnoreCase(requestedFormat));
        String effectiveFormat = isMixed ? "MIXED_DOUBLES" : (isDoubles ? "DOUBLES" : "SINGLES");
        return new CategoryCtx(categoryId, catName, discipline, matchFormat, catGender, ageGroup, effectiveFormat);
    }

    private ParsedSheet parseCsv(byte[] bytes, CategoryCtx cat, String mappingJson) {
        if (bytes == null || bytes.length == 0 || bytes.length > MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "CSV file must be between 1 byte and 2 MB.");
        }
        String text = new String(bytes, StandardCharsets.UTF_8).replace("\uFEFF", "");
        List<String> nonEmptyLines = new ArrayList<>();
        for (String line : text.split("\\r?\\n")) {
            String t = line.trim();
            if (!t.isEmpty() && !t.startsWith("#")) {
                nonEmptyLines.add(line);
            }
        }
        if (nonEmptyLines.size() < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "CSV must include header row and at least one data row.");
        }
        if (nonEmptyLines.size() - 1 > MAX_ROWS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "CSV exceeds max 500 rows per batch.");
        }

        List<String> headers = splitCsvLine(nonEmptyLines.get(0));
        Map<String, Integer> headerIndex = new HashMap<>();
        for (int i = 0; i < headers.size(); i++) {
            headerIndex.put(normalizeKey(headers.get(i)), i);
        }

        Map<String, String> overrides = parseMappingJson(mappingJson);
        Map<String, String> detectedMapping = new LinkedHashMap<>();
        detectedMapping.put("player1_name", detectHeader(headers, headerIndex, overrides, "player1_name",
                List.of("player1_name", "player_1_name", "full_name", "player_name", "name", "athlete_name")));
        detectedMapping.put("player1_email", detectHeader(headers, headerIndex, overrides, "player1_email",
                List.of("player1_email", "player_1_email", "email", "email_address", "player_email")));
        detectedMapping.put("player1_phone", detectHeader(headers, headerIndex, overrides, "player1_phone",
                List.of("player1_phone", "player_1_phone", "phone", "mobile", "mobile_number", "contact")));
        detectedMapping.put("player1_gender", detectHeader(headers, headerIndex, overrides, "player1_gender",
                List.of("player1_gender", "player_1_gender", "gender", "sex")));
        detectedMapping.put("player1_dob", detectHeader(headers, headerIndex, overrides, "player1_dob",
                List.of("player1_dob", "player_1_dob", "date_of_birth", "dob", "birth_date")));
        detectedMapping.put("club_name", detectHeader(headers, headerIndex, overrides, "club_name",
                List.of("club_name", "club", "organization", "department", "team_club")));

        if (cat.isDoubles()) {
            detectedMapping.put("team_name", detectHeader(headers, headerIndex, overrides, "team_name",
                    List.of("team_name", "team", "pair_name")));
            detectedMapping.put("player2_name", detectHeader(headers, headerIndex, overrides, "player2_name",
                    List.of("player2_name", "player_2_name", "partner_name", "partner_full_name")));
            detectedMapping.put("player2_email", detectHeader(headers, headerIndex, overrides, "player2_email",
                    List.of("player2_email", "player_2_email", "partner_email")));
            detectedMapping.put("player2_phone", detectHeader(headers, headerIndex, overrides, "player2_phone",
                    List.of("player2_phone", "player_2_phone", "partner_phone", "partner_mobile")));
            detectedMapping.put("player2_gender", detectHeader(headers, headerIndex, overrides, "player2_gender",
                    List.of("player2_gender", "player_2_gender", "partner_gender")));
            detectedMapping.put("player2_dob", detectHeader(headers, headerIndex, overrides, "player2_dob",
                    List.of("player2_dob", "player_2_dob", "partner_dob", "partner_date_of_birth")));
        }

        List<List<String>> dataRows = new ArrayList<>();
        for (int r = 1; r < nonEmptyLines.size(); r++) {
            dataRows.add(splitCsvLine(nonEmptyLines.get(r)));
        }
        return new ParsedSheet(headers, headerIndex, detectedMapping, dataRows);
    }

    private List<EvaluatedRow> evaluateRows(UUID orgId, UUID tournamentId, CategoryCtx cat, ParsedSheet parsed) {
        var uniqueRule = ruleService.getEffectiveUniqueRule(orgId, tournamentId);
        boolean tournamentEmailScope = "EMAIL_TOURNAMENT".equalsIgnoreCase(uniqueRule.legacyDuplicateRule());

        Set<String> existingEmails = new HashSet<>();
        if (tournamentEmailScope) {
            jdbcTemplate.query("""
                    SELECT LOWER(TRIM(p.email))
                    FROM registration_participants rp
                    JOIN registrations r ON r.id = rp.registration_id
                    JOIN players p ON p.id = rp.player_id
                    WHERE r.tournament_id = ? AND rp.active_flag = TRUE
                      AND r.status NOT IN ('REJECTED', 'WITHDRAWN', 'CANCELLED')
                      AND p.email IS NOT NULL AND TRIM(p.email) <> ''
                    """, rs -> { existingEmails.add(rs.getString(1)); }, tournamentId);
        } else {
            jdbcTemplate.query("""
                    SELECT LOWER(TRIM(p.email))
                    FROM registration_participants rp
                    JOIN registrations r ON r.id = rp.registration_id
                    JOIN players p ON p.id = rp.player_id
                    WHERE rp.category_id = ? AND rp.active_flag = TRUE
                      AND r.status NOT IN ('REJECTED', 'WITHDRAWN', 'CANCELLED')
                      AND p.email IS NOT NULL AND TRIM(p.email) <> ''
                    """, rs -> { existingEmails.add(rs.getString(1)); }, cat.categoryId);
        }

        Set<String> existingIdentityHashes = new HashSet<>();
        if (uniqueRule.enabled() && !"LEGACY".equals(uniqueRule.mode())) {
            String keySql = "ORGANIZATION".equals(uniqueRule.scope())
                    ? "SELECT identity_key_hash FROM registration_identity_keys WHERE organization_id = ? AND scope_type = 'ORGANIZATION' AND active_flag = TRUE"
                    : ("CATEGORY".equals(uniqueRule.scope())
                    ? "SELECT identity_key_hash FROM registration_identity_keys WHERE tournament_id = ? AND category_id = ? AND scope_type = 'CATEGORY' AND active_flag = TRUE"
                    : "SELECT identity_key_hash FROM registration_identity_keys WHERE tournament_id = ? AND scope_type = 'TOURNAMENT' AND active_flag = TRUE");
            if ("ORGANIZATION".equals(uniqueRule.scope())) {
                jdbcTemplate.query(keySql, rs -> { existingIdentityHashes.add(rs.getString(1)); }, orgId);
            } else if ("CATEGORY".equals(uniqueRule.scope())) {
                jdbcTemplate.query(keySql, rs -> { existingIdentityHashes.add(rs.getString(1)); }, tournamentId, cat.categoryId);
            } else {
                jdbcTemplate.query(keySql, rs -> { existingIdentityHashes.add(rs.getString(1)); }, tournamentId);
            }
        }

        Set<String> seenBatchEmails = new HashSet<>();
        Set<String> seenBatchPairs = new HashSet<>();
        Set<String> seenBatchIdentityHashes = new HashSet<>();
        List<EvaluatedRow> evaluated = new ArrayList<>();

        for (int idx = 0; idx < parsed.rows.size(); idx++) {
            int rowNum = idx + 2;
            List<String> cols = parsed.rows.get(idx);
            String teamName = readCell(cols, parsed, "team_name");
            String p1Name = readCell(cols, parsed, "player1_name");
            String p1Email = readCell(cols, parsed, "player1_email").toLowerCase(Locale.ROOT);
            String p1Phone = readCell(cols, parsed, "player1_phone");
            String p1Gender = readCell(cols, parsed, "player1_gender").toUpperCase(Locale.ROOT);
            String p1DobStr = readCell(cols, parsed, "player1_dob");
            String club = readCell(cols, parsed, "club_name");

            String p2Name = readCell(cols, parsed, "player2_name");
            String p2Email = readCell(cols, parsed, "player2_email").toLowerCase(Locale.ROOT);
            String p2Phone = readCell(cols, parsed, "player2_phone");
            String p2Gender = readCell(cols, parsed, "player2_gender").toUpperCase(Locale.ROOT);
            String p2DobStr = readCell(cols, parsed, "player2_dob");

            if (p1Gender.isBlank() && !cat.isMixedDoubles() && "FEMALE".equalsIgnoreCase(cat.catGender)) {
                p1Gender = "FEMALE";
            } else if (p1Gender.isBlank() && !cat.isMixedDoubles() && "MALE".equalsIgnoreCase(cat.catGender)) {
                p1Gender = "MALE";
            }

            if (isDangerous(teamName) || isDangerous(p1Name) || isDangerous(p1Email) || isDangerousPhone(p1Phone)
                    || isDangerous(club) || isDangerous(p2Name) || isDangerous(p2Email) || isDangerousPhone(p2Phone)) {
                evaluated.add(errRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, null, p2Name, p2Email, p2Phone, p2Gender, null, club,
                        "Rejected unsafe formula/XSS value."));
                continue;
            }
            if (p1Name.isBlank()) {
                evaluated.add(errRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, null, p2Name, p2Email, p2Phone, p2Gender, null, club,
                        "Missing Player 1 full name."));
                continue;
            }
            if (p1Email.isBlank() || !p1Email.contains("@")) {
                evaluated.add(errRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, null, p2Name, p2Email, p2Phone, p2Gender, null, club,
                        "Valid Player 1 email is required."));
                continue;
            }
            if (!Set.of("MALE", "FEMALE", "OTHER").contains(p1Gender)) {
                evaluated.add(errRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, null, p2Name, p2Email, p2Phone, p2Gender, null, club,
                        "Player 1 gender must be MALE, FEMALE, or OTHER."));
                continue;
            }
            LocalDate p1Dob = parseDob(p1DobStr);
            if (!p1DobStr.isBlank() && p1Dob == null) {
                evaluated.add(errRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, null, p2Name, p2Email, p2Phone, p2Gender, null, club,
                        "Invalid Player 1 date_of_birth (expected YYYY-MM-DD)."));
                continue;
            }
            if (isWeightRunner(cat) && (p1Dob == null || Period.between(p1Dob, LocalDate.now()).getYears() <= 45)) {
                evaluated.add(errRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob, p2Name, p2Email, p2Phone, p2Gender, null, club,
                        "Veterans (45+) requires Player 1 age strictly > 45."));
                continue;
            }

            if (existingEmails.contains(p1Email) || !seenBatchEmails.add(p1Email)) {
                evaluated.add(dupRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob, p2Name, p2Email, p2Phone, p2Gender, null, club,
                        "Duplicate Player 1 email (" + p1Email + ") in category or CSV batch."));
                continue;
            }
            String p1IdHash = ruleService.computeBatchIdentityHash(uniqueRule, csvRowAttributes(orgId, cols, parsed, p1Name, p1Email, p1Phone, p1Gender, p1DobStr, club));
            if (p1IdHash != null && (existingIdentityHashes.contains(p1IdHash) || !seenBatchIdentityHashes.add(p1IdHash))) {
                evaluated.add(dupRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob, p2Name, p2Email, p2Phone, p2Gender, null, club,
                        "Duplicate Player 1 detected under Unique Identification Rule (" + String.join(" + ", uniqueRule.attributeKeys()) + ")."));
                continue;
            }

            LocalDate p2Dob = null;
            if (cat.isDoubles()) {
                if (p2Name.isBlank()) {
                    evaluated.add(errRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob, p2Name, p2Email, p2Phone, p2Gender, null, club,
                            "Doubles format requires Player 2 full name."));
                    continue;
                }
                if (p2Email.isBlank() || !p2Email.contains("@")) {
                    evaluated.add(errRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob, p2Name, p2Email, p2Phone, p2Gender, null, club,
                            "Valid Player 2 email is required for Doubles/Mixed Doubles."));
                    continue;
                }
                if (p1Email.equalsIgnoreCase(p2Email)) {
                    evaluated.add(errRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob, p2Name, p2Email, p2Phone, p2Gender, null, club,
                            "Player 1 and Player 2 cannot share the same email."));
                    continue;
                }
                if (!Set.of("MALE", "FEMALE", "OTHER").contains(p2Gender)) {
                    evaluated.add(errRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob, p2Name, p2Email, p2Phone, p2Gender, null, club,
                            "Player 2 gender must be MALE, FEMALE, or OTHER."));
                    continue;
                }
                p2Dob = parseDob(p2DobStr);
                if (!p2DobStr.isBlank() && p2Dob == null) {
                    evaluated.add(errRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob, p2Name, p2Email, p2Phone, p2Gender, null, club,
                            "Invalid Player 2 date_of_birth (expected YYYY-MM-DD)."));
                    continue;
                }
                if (isWeightRunner(cat) && (p2Dob == null || Period.between(p2Dob, LocalDate.now()).getYears() <= 45)) {
                    evaluated.add(errRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob, p2Name, p2Email, p2Phone, p2Gender, p2Dob, club,
                            "Veterans (45+) requires Player 2 age strictly > 45."));
                    continue;
                }
                if (cat.isMixedDoubles()) {
                    boolean validMixed = ("MALE".equals(p1Gender) && "FEMALE".equals(p2Gender))
                            || ("FEMALE".equals(p1Gender) && "MALE".equals(p2Gender));
                    if (!validMixed) {
                        evaluated.add(errRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob, p2Name, p2Email, p2Phone, p2Gender, p2Dob, club,
                                "Mixed Doubles requires one MALE and one FEMALE player."));
                        continue;
                    }
                } else {
                    if ("MALE".equalsIgnoreCase(cat.catGender) && (!"MALE".equals(p1Gender) || !"MALE".equals(p2Gender))) {
                        evaluated.add(errRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob, p2Name, p2Email, p2Phone, p2Gender, p2Dob, club,
                                cat.categoryName + " requires two MALE players."));
                        continue;
                    }
                    if ("FEMALE".equalsIgnoreCase(cat.catGender) && (!"FEMALE".equals(p1Gender) || !"FEMALE".equals(p2Gender))) {
                        evaluated.add(errRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob, p2Name, p2Email, p2Phone, p2Gender, p2Dob, club,
                                cat.categoryName + " requires two FEMALE players."));
                        continue;
                    }
                }
                if (existingEmails.contains(p2Email) || !seenBatchEmails.add(p2Email)) {
                    evaluated.add(dupRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob, p2Name, p2Email, p2Phone, p2Gender, p2Dob, club,
                            "Duplicate Player 2 email (" + p2Email + ") in category or CSV batch."));
                    continue;
                }
                String p2IdHash = ruleService.computeBatchIdentityHash(uniqueRule, csvRowAttributes(orgId, cols, parsed, p2Name, p2Email, p2Phone, p2Gender, p2DobStr, club));
                if (p2IdHash != null && (existingIdentityHashes.contains(p2IdHash) || !seenBatchIdentityHashes.add(p2IdHash))) {
                    evaluated.add(dupRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob, p2Name, p2Email, p2Phone, p2Gender, p2Dob, club,
                            "Duplicate Player 2 detected under Unique Identification Rule (" + String.join(" + ", uniqueRule.attributeKeys()) + ")."));
                    continue;
                }
                String pairKey = p1Email.compareTo(p2Email) < 0 ? p1Email + "|" + p2Email : p2Email + "|" + p1Email;
                if (!seenBatchPairs.add(pairKey)) {
                    evaluated.add(dupRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob, p2Name, p2Email, p2Phone, p2Gender, p2Dob, club,
                            "Duplicate team pair in CSV batch."));
                    continue;
                }
            } else {
                if ("MALE".equalsIgnoreCase(cat.catGender) && !"MALE".equals(p1Gender)) {
                    evaluated.add(errRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob, "", "", "", "", null, club,
                            cat.categoryName + " requires MALE players."));
                    continue;
                }
                if ("FEMALE".equalsIgnoreCase(cat.catGender) && !"FEMALE".equals(p1Gender)) {
                    evaluated.add(errRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob, "", "", "", "", null, club,
                            cat.categoryName + " requires FEMALE players."));
                    continue;
                }
            }

            evaluated.add(new EvaluatedRow(
                    rowNum, teamName.isBlank() ? null : teamName,
                    p1Name, p1Email, p1Phone.isBlank() ? null : p1Phone, p1Gender, p1Dob,
                    p2Name.isBlank() ? null : p2Name, p2Email.isBlank() ? null : p2Email,
                    p2Phone.isBlank() ? null : p2Phone, p2Gender.isBlank() ? null : p2Gender, p2Dob,
                    club.isBlank() ? null : club,
                    "VALID", "Ready to import"
            ));
        }
        return evaluated;
    }

    private CsvImportSummaryDto buildSummary(CategoryCtx cat, ParsedSheet parsed, List<EvaluatedRow> rows, int importedCount) {
        int valid = 0;
        int invalid = 0;
        int duplicate = 0;
        int skipped = 0;
        StringBuilder errCsv = new StringBuilder("row_number,status,player1_name,player1_email,player2_name,player2_email,reason\n");
        List<CsvImportRowDto> rowDtos = new ArrayList<>();
        for (EvaluatedRow r : rows) {
            if ("VALID".equals(r.status)) valid++;
            else if ("DUPLICATE".equals(r.status)) { duplicate++; skipped++; }
            else if ("ERROR".equals(r.status)) { invalid++; skipped++; }
            else if ("SKIPPED".equals(r.status)) { skipped++; }

            if (!"VALID".equals(r.status) && !"IMPORTED".equals(r.status)) {
                errCsv.append(r.rowNumber).append(',')
                        .append(csvEscape(r.status)).append(',')
                        .append(csvEscape(r.p1Name)).append(',')
                        .append(csvEscape(r.p1Email)).append(',')
                        .append(csvEscape(r.p2Name)).append(',')
                        .append(csvEscape(r.p2Email)).append(',')
                        .append(csvEscape(r.message)).append('\n');
            }
            rowDtos.add(new CsvImportRowDto(
                    r.rowNumber, r.teamName, r.p1Name, r.p1Email, r.p1Gender,
                    r.p2Name, r.p2Email, r.p2Gender, r.clubName, r.status, r.message
            ));
        }
        return new CsvImportSummaryDto(
                cat.effectiveFormat, cat.categoryId, cat.categoryName,
                rows.size(), valid, invalid, duplicate, importedCount, skipped,
                parsed.headers, parsed.detectedMapping, rowDtos, errCsv.toString()
        );
    }

    private String readCell(List<String> cols, ParsedSheet parsed, String logicalField) {
        String headerName = parsed.detectedMapping.get(logicalField);
        if (headerName == null || headerName.isBlank()) return "";
        Integer idx = parsed.headerIndex.get(normalizeKey(headerName));
        if (idx == null || idx < 0 || idx >= cols.size()) return "";
        return cols.get(idx).trim();
    }

    private String detectHeader(List<String> headers, Map<String, Integer> headerIndex, Map<String, String> overrides,
                                String logicalField, List<String> candidates) {
        String override = overrides.get(logicalField);
        if (override != null && !override.isBlank() && headerIndex.containsKey(normalizeKey(override))) {
            return headers.get(headerIndex.get(normalizeKey(override)));
        }
        for (String cand : candidates) {
            Integer idx = headerIndex.get(normalizeKey(cand));
            if (idx != null) {
                return headers.get(idx);
            }
        }
        return "";
    }

    private Map<String, String> parseMappingJson(String json) {
        if (json == null || json.isBlank()) return Map.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception ex) {
            return Map.of();
        }
    }

    private List<String> splitCsvLine(String line) {
        List<String> cells = new ArrayList<>();
        StringBuilder cur = new StringBuilder();
        boolean inQuotes = false;
        for (int i = 0; i < line.length(); i++) {
            char ch = line.charAt(i);
            if (ch == '"') {
                if (inQuotes && i + 1 < line.length() && line.charAt(i + 1) == '"') {
                    cur.append('"');
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (ch == ',' && !inQuotes) {
                cells.add(cur.toString().trim());
                cur.setLength(0);
            } else {
                cur.append(ch);
            }
        }
        cells.add(cur.toString().trim());
        return cells;
    }

    private String normalizeKey(String s) {
        return s == null ? "" : s.trim().toLowerCase(Locale.ROOT).replaceAll("[\\s\\-]+", "_");
    }

    private LocalDate parseDob(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return LocalDate.parse(raw.trim());
        } catch (Exception ex) {
            return null;
        }
    }

    private boolean isWeightRunner(CategoryCtx cat) {
        String ag = cat.ageGroup != null ? cat.ageGroup.toUpperCase(Locale.ROOT) : "";
        String disc = cat.discipline != null ? cat.discipline.toUpperCase(Locale.ROOT) : "";
        return ag.contains("WEIGHT") || ag.contains("VETERAN") || ag.contains("45")
                || "WR".equals(disc) || "WRD".equals(disc) || "WRXD".equals(disc)
                || "WR_DOUBLES".equals(disc) || "WR_XD".equals(disc) || disc.contains("WEIGHT") || disc.contains("VETERAN");
    }

    private boolean isDangerousPhone(String val) {
        if (val == null || val.isEmpty()) return false;
        if (val.matches("^\\+?[0-9][0-9 \\-()]{4,24}$")) return false;
        return isDangerous(val);
    }

    private boolean isDangerous(String val) {
        if (val == null || val.isEmpty()) return false;
        char c = val.charAt(0);
        if (c == '=' || c == '+' || c == '@' || c == '\t' || c == '\r') return true;
        if (c == '-' && !val.matches("^-[0-9]+$")) return true;
        String low = val.toLowerCase(Locale.ROOT);
        return low.contains("<script") || low.contains("javascript:") || low.contains("onerror=");
    }

    private String csvEscape(String s) {
        if (s == null) return "";
        String safe = s;
        if (!safe.isEmpty()) {
            char first = safe.charAt(0);
            if (first == '=' || first == '+' || first == '-' || first == '@') {
                safe = "'" + safe;
            }
        }
        return "\"" + safe.replace("\"", "\"\"") + "\"";
    }

    private EvaluatedRow errRow(int rowNum, String teamName, String p1Name, String p1Email, String p1Phone, String p1Gender, LocalDate p1Dob,
                                String p2Name, String p2Email, String p2Phone, String p2Gender, LocalDate p2Dob, String club, String msg) {
        return new EvaluatedRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob,
                p2Name, p2Email, p2Phone, p2Gender, p2Dob, club, "ERROR", msg);
    }

    private EvaluatedRow dupRow(int rowNum, String teamName, String p1Name, String p1Email, String p1Phone, String p1Gender, LocalDate p1Dob,
                                String p2Name, String p2Email, String p2Phone, String p2Gender, LocalDate p2Dob, String club, String msg) {
        return new EvaluatedRow(rowNum, teamName, p1Name, p1Email, p1Phone, p1Gender, p1Dob,
                p2Name, p2Email, p2Phone, p2Gender, p2Dob, club, "DUPLICATE", msg);
    }

    private Map<String, String> csvRowAttributes(
            UUID orgId,
            List<String> cols,
            ParsedSheet parsed,
            String name,
            String email,
            String phone,
            String gender,
            String dobStr,
            String club
    ) {
        Map<String, String> m = new HashMap<>();
        for (var e : parsed.headerIndex.entrySet()) {
            int idx = e.getValue();
            if (idx >= 0 && idx < cols.size()) {
                m.put(e.getKey(), cols.get(idx));
            }
        }
        String clean = name == null ? "" : name.trim().replaceAll("\\s+", " ");
        m.put("full_name", clean);
        int sp = clean.indexOf(' ');
        m.put("first_name", sp > 0 ? clean.substring(0, sp) : clean);
        m.put("last_name", sp > 0 ? clean.substring(sp + 1) : "");
        m.put("email", email);
        m.put("phone", phone);
        m.put("gender", gender);
        m.put("date_of_birth", dobStr);
        m.put("club_name", club);
        m.put("organization_id", orgId.toString());
        return m;
    }

    private record CategoryCtx(UUID categoryId, String categoryName, String discipline, String matchFormat, String catGender, String ageGroup, String effectiveFormat) {
        boolean isDoubles() { return "DOUBLES".equalsIgnoreCase(matchFormat); }
        boolean isMixedDoubles() { return "MIXED_DOUBLES".equals(effectiveFormat); }
    }

    private record ParsedSheet(List<String> headers, Map<String, Integer> headerIndex, Map<String, String> detectedMapping, List<List<String>> rows) {}

    private record EvaluatedRow(
            int rowNumber, String teamName,
            String p1Name, String p1Email, String p1Phone, String p1Gender, LocalDate p1Dob,
            String p2Name, String p2Email, String p2Phone, String p2Gender, LocalDate p2Dob,
            String clubName, String status, String message
    ) {}
}
