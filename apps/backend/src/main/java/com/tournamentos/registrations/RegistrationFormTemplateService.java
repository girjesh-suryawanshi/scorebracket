package com.tournamentos.registrations;

import com.tournamentos.audit.AuditService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Data-driven intelligent registration form template engine driven by Competition Level and Tournament Type.
 * Supports non-destructive MERGE (preserving org customizations) and explicit REPLACE after confirmation.
 */
@Service
public class RegistrationFormTemplateService {

    public record TemplateFieldSpec(
            String fieldKey,
            String label,
            String fieldType,
            String placeholder,
            String helpText,
            boolean required,
            String optionsJson,
            String validationJson
    ) {}

    public record CoreFieldSummary(
            String label,
            String type,
            boolean required,
            String purpose
    ) {}

    public record TemplateSuggestionDto(
            String templateCode,
            String title,
            String description,
            String level,
            String tournamentType,
            List<CoreFieldSummary> includedIdentityFields,
            List<TemplateFieldSpec> suggestedFields,
            boolean hasExistingFields,
            int existingFieldCount
    ) {}

    public record ApplyTemplateRequest(
            String level,
            String tournamentType,
            String mode
    ) {}

    public record ApplyTemplateResultDto(
            String templateCode,
            String mode,
            int addedCount,
            int preservedCount,
            List<DynamicRegistrationFormService.FormFieldDto> fields
    ) {}

    public record LibraryFieldDto(
            String group,
            String groupLabel,
            String fieldKey,
            String label,
            String fieldType,
            String placeholder,
            String helpText,
            boolean defaultRequired,
            String optionsJson,
            String validationJson,
            boolean partnerApplicable
    ) {}

    private final DynamicRegistrationFormService dynamicFormService;
    private final JdbcTemplate jdbcTemplate;
    private final AuditService auditService;

    public RegistrationFormTemplateService(
            DynamicRegistrationFormService dynamicFormService,
            JdbcTemplate jdbcTemplate,
            AuditService auditService
    ) {
        this.dynamicFormService = dynamicFormService;
        this.jdbcTemplate = jdbcTemplate;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public TemplateSuggestionDto suggestForTournament(
            UUID orgId,
            UUID tournamentId,
            String levelOverride,
            String typeOverride
    ) {
        Map<String, Object> tRow = jdbcTemplate.queryForMap(
                "SELECT level, tournament_type FROM tournaments WHERE id = ? AND organization_id = ?",
                tournamentId, orgId
        );
        String level = normalize(levelOverride != null && !levelOverride.isBlank() ? levelOverride : String.valueOf(tRow.get("level")));
        String type = normalize(typeOverride != null && !typeOverride.isBlank() ? typeOverride : String.valueOf(tRow.get("tournament_type")));

        List<DynamicRegistrationFormService.FormFieldDto> existing = dynamicFormService.listFields(orgId, tournamentId, null, true);
        TemplateDefinition def = resolveTemplate(level, type);

        return new TemplateSuggestionDto(
                def.code(),
                def.title(),
                def.description(),
                level,
                type,
                def.coreFields(),
                def.customFields(),
                !existing.isEmpty(),
                existing.size()
        );
    }

    @Transactional
    public ApplyTemplateResultDto applyTemplate(
            UUID orgId,
            UUID tournamentId,
            UUID actorUserId,
            ApplyTemplateRequest req
    ) {
        String mode = req != null && req.mode() != null && "REPLACE".equalsIgnoreCase(req.mode().trim())
                ? "REPLACE"
                : "MERGE";
        TemplateSuggestionDto suggestion = suggestForTournament(
                orgId,
                tournamentId,
                req != null ? req.level() : null,
                req != null ? req.tournamentType() : null
        );

        List<DynamicRegistrationFormService.FormFieldDto> existingAll =
                dynamicFormService.listFields(orgId, tournamentId, null, true);
        List<DynamicRegistrationFormService.FormFieldDto> existingTournamentLevel = existingAll.stream()
                .filter(f -> f.categoryId() == null)
                .toList();

        if ("REPLACE".equals(mode) && !existingTournamentLevel.isEmpty()) {
            for (var field : existingTournamentLevel) {
                dynamicFormService.deleteField(orgId, tournamentId, field.id(), actorUserId);
            }
            existingTournamentLevel = List.of();
        }

        Set<String> existingKeys = new java.util.HashSet<>();
        for (var f : existingTournamentLevel) {
            existingKeys.add(f.fieldKey().toLowerCase(Locale.ROOT));
        }

        int added = 0;
        int order = existingTournamentLevel.size() * 10 + 10;
        for (TemplateFieldSpec spec : suggestion.suggestedFields()) {
            if (existingKeys.contains(spec.fieldKey().toLowerCase(Locale.ROOT))) {
                continue;
            }
            dynamicFormService.createField(
                    orgId,
                    tournamentId,
                    actorUserId,
                    new DynamicRegistrationFormService.UpsertFormFieldRequest(
                            null,
                            spec.fieldKey(),
                            spec.label(),
                            spec.fieldType(),
                            spec.placeholder(),
                            spec.helpText(),
                            spec.required(),
                            spec.optionsJson(),
                            spec.validationJson(),
                            order,
                            true
                    )
            );
            order += 10;
            added++;
        }

        jdbcTemplate.update(
                "UPDATE tournaments SET registration_form_template = ?, updated_at = NOW() WHERE id = ? AND organization_id = ?",
                suggestion.templateCode(), tournamentId, orgId
        );
        auditService.record(
                orgId,
                actorUserId,
                "REG_FORM_TEMPLATE_APPLIED",
                "TOURNAMENT",
                tournamentId.toString(),
                "{\"template\":\"" + suggestion.templateCode() + "\",\"mode\":\"" + mode + "\",\"added\":" + added + "}"
        );

        return new ApplyTemplateResultDto(
                suggestion.templateCode(),
                mode,
                added,
                existingTournamentLevel.size(),
                dynamicFormService.listFields(orgId, tournamentId, null, true)
        );
    }

    @Transactional(readOnly = true)
    public List<LibraryFieldDto> getMasterFieldLibrary() {
        return MASTER_LIBRARY;
    }

    private TemplateDefinition resolveTemplate(String level, String type) {
        if ("CORPORATE".equals(level) || "INTERNAL_EVENT".equals(type)) {
            return CORPORATE_TEMPLATE;
        }
        if ("SCHOOL".equals(level) || "INTER_SCHOOL".equals(type)) {
            return SCHOOL_TEMPLATE;
        }
        if ("COLLEGE".equals(level) || "UNIVERSITY".equals(level) || "INTER_COLLEGE".equals(type)) {
            return COLLEGE_TEMPLATE;
        }
        return OPEN_TEMPLATE;
    }

    private static String normalize(String v) {
        return v == null ? "" : v.trim().toUpperCase(Locale.ROOT);
    }

    private record TemplateDefinition(
            String code,
            String title,
            String description,
            List<CoreFieldSummary> coreFields,
            List<TemplateFieldSpec> customFields
    ) {}

    private static final String PHONE_VALIDATION = "{\"pattern\":\"^[0-9+\\\\-\\\\s()]{10,18}$\",\"patternMessage\":\"Enter a valid 10-15 digit mobile number.\"}";
    private static final String PHOTO_VALIDATION = "{\"maxFileMb\":5}";
    private static final String DEFAULT_DEPARTMENT_OPTIONS = "[\"Operations\",\"Engineering\",\"Technical\",\"Transmission & Distribution\",\"Finance & Accounts\",\"Human Resources\",\"Administration\",\"Information Technology\",\"Sales & Marketing\",\"Procurement & Supply Chain\",\"Legal & Compliance\",\"Research & Development\",\"Sports & Cultural\",\"Other\"]";
    private static final String DEFAULT_DESIGNATION_OPTIONS = "[\"Associate\",\"Executive\",\"Junior Officer\",\"Officer\",\"Junior Engineer\",\"Assistant Engineer\",\"Engineer\",\"Senior Engineer\",\"Executive Engineer\",\"Assistant Manager\",\"Manager\",\"Senior Manager\",\"Team Lead / Architect\",\"Assistant General Manager\",\"Deputy General Manager\",\"General Manager\",\"Vice President\",\"Director\",\"Faculty / Professor\",\"Student\",\"Coach\",\"Other\"]";

    private static final List<LibraryFieldDto> MASTER_LIBRARY = List.of(
            // Corporate / Employee Event Fields
            new LibraryFieldDto("CORPORATE", "Corporate / Employee", "employee_number", "Employee Number / Employee ID", "TEXT", "e.g. EMP-1042", "Official corporate employee code", true, null, "{\"minLength\":2,\"maxLength\":40}", true),
            new LibraryFieldDto("CORPORATE", "Corporate / Employee", "department_name", "Department Name", "DROPDOWN", null, "Used for department separation in draws", true, DEFAULT_DEPARTMENT_OPTIONS, null, true),
            new LibraryFieldDto("CORPORATE", "Corporate / Employee", "designation", "Designation", "DROPDOWN", null, "Current role / title (select Other to type custom)", false, DEFAULT_DESIGNATION_OPTIONS, null, true),
            new LibraryFieldDto("CORPORATE", "Corporate / Employee", "place_of_posting", "Place of Posting", "TEXT", "e.g. Mumbai HQ / Indore Plant", "Office / unit location", true, null, null, true),
            new LibraryFieldDto("CORPORATE", "Corporate / Employee", "work_email", "Official Work Email", "EMAIL", "name@company.com", "Corporate domain verification email", false, null, null, false),
            new LibraryFieldDto("CORPORATE", "Corporate / Employee", "reporting_office", "Division / Circle / Branch", "TEXT", "e.g. Indore Region", "Regional unit or branch office", false, null, null, true),

            // School & College Fields
            new LibraryFieldDto("ACADEMIC", "School & College", "admission_number", "Admission Number / Student ID", "TEXT", "e.g. SCH-2026-412", "School roll / admission ID", true, null, "{\"minLength\":2,\"maxLength\":40}", false),
            new LibraryFieldDto("ACADEMIC", "School & College", "enrollment_number", "Enrollment Number / University ID", "TEXT", "e.g. UNIV-2026-8812", "Official college/university registration ID", true, null, "{\"minLength\":2,\"maxLength\":48}", false),
            new LibraryFieldDto("ACADEMIC", "School & College", "school_name", "School Name", "TEXT", "e.g. Delhi Public School", "Used for school separation in Round 1", true, null, null, false),
            new LibraryFieldDto("ACADEMIC", "School & College", "college_name", "College / University Name", "TEXT", "e.g. COEP Technological University", "Institution represented", true, null, null, false),
            new LibraryFieldDto("ACADEMIC", "School & College", "class_grade", "Class", "DROPDOWN", null, "Current academic standard", true, "[\"Class 4\",\"Class 5\",\"Class 6\",\"Class 7\",\"Class 8\",\"Class 9\",\"Class 10\",\"Class 11\",\"Class 12\"]", null, false),
            new LibraryFieldDto("ACADEMIC", "School & College", "section", "Section", "TEXT", "e.g. A", "Class section (optional)", false, null, "{\"maxLength\":16}", false),
            new LibraryFieldDto("ACADEMIC", "School & College", "course", "Course", "TEXT", "e.g. B.Tech / MBA / B.Sc", "Degree or academic program", true, null, null, false),
            new LibraryFieldDto("ACADEMIC", "School & College", "year_semester", "Year / Semester", "DROPDOWN", null, "Current year or semester", true, "[\"1st Year\",\"2nd Year\",\"3rd Year\",\"4th Year\",\"5th Year\",\"Postgraduate\"]", null, false),
            new LibraryFieldDto("ACADEMIC", "School & College", "department", "Academic Department", "TEXT", "e.g. Computer Science", "Academic department (used for draw separation)", true, null, null, false),
            new LibraryFieldDto("ACADEMIC", "School & College", "guardian_contact", "Parent / Guardian Contact Number", "PHONE", "e.g. +91 9876543210", "Required emergency parent contact", true, null, PHONE_VALIDATION, false),

            // Sports, Location & Verification Fields
            new LibraryFieldDto("SPORTS", "Sports, ID & Apparel", "player_photograph", "Player Photograph", "IMAGE", null, "Passport-size photo for ID pass (max 5 MB)", false, null, PHOTO_VALIDATION, false),
            new LibraryFieldDto("SPORTS", "Sports, ID & Apparel", "city", "City", "TEXT", "e.g. Pune", "Player city", false, null, null, false),
            new LibraryFieldDto("SPORTS", "Sports, ID & Apparel", "state", "State", "TEXT", "e.g. Maharashtra", "Player state", false, null, null, false),
            new LibraryFieldDto("SPORTS", "Sports, ID & Apparel", "club_academy", "Club / Academy Name", "TEXT", "e.g. Prakash Padukone Academy", "Used for optional same-club draw separation", false, null, null, false),
            new LibraryFieldDto("SPORTS", "Sports, ID & Apparel", "bai_id", "BAI / State Association ID", "TEXT", "e.g. BAI-MP-1042", "Official federation player ID", false, null, "{\"minLength\":3,\"maxLength\":32}", false),
            new LibraryFieldDto("SPORTS", "Sports, ID & Apparel", "tshirt_size", "Jersey / T-Shirt Size", "DROPDOWN", null, "Tournament kit apparel size", false, "[\"XS\",\"S\",\"M\",\"L\",\"XL\",\"XXL\"]", null, false),
            new LibraryFieldDto("SPORTS", "Sports, ID & Apparel", "emergency_contact", "Emergency Contact Number", "PHONE", "+91 98XXXXXXXX", "On-site medical emergency phone", false, null, PHONE_VALIDATION, false),
            new LibraryFieldDto("SPORTS", "Sports, ID & Apparel", "id_proof_upload", "Employee / Govt ID Document", "FILE", null, "PDF or photo ID verification (max 5 MB)", false, null, PHOTO_VALIDATION, false),
            new LibraryFieldDto("SPORTS", "Sports, ID & Apparel", "medical_note", "Medical / Allergy Note", "TEXTAREA", "Any medical conditions organizers should know", "Optional court safety disclosure", false, null, "{\"maxLength\":400}", false),
            new LibraryFieldDto("SPORTS", "Sports, ID & Apparel", "rules_consent", "I confirm all entered details are accurate & agree to tournament rules", "CHECKBOX", null, "Fair-play declaration", true, null, null, false)
    );

    private static final List<CoreFieldSummary> STANDARD_CORE_FIELDS = List.of(
            new CoreFieldSummary("Full Name (Employee / Student / Player Name)", "TEXT", true, "Primary player identity on draws & certificates"),
            new CoreFieldSummary("Mobile Number", "TEXT", true, "Court call alerts & QR self check-in OTP"),
            new CoreFieldSummary("Email Address", "TEXT", true, "Registration pass & confirmation"),
            new CoreFieldSummary("Date of Birth", "DATE", true, "Age & Veterans (45+) eligibility check"),
            new CoreFieldSummary("Gender", "RADIO", true, "Category eligibility verification")
    );

    private static final TemplateDefinition CORPORATE_TEMPLATE = new TemplateDefinition(
            "CORPORATE_INTERNAL",
            "Corporate / Employee Event Registration Pack",
            "Automatically collects employee ID, department, designation, place of posting, and player photo alongside contact details.",
            STANDARD_CORE_FIELDS,
            List.of(
                    new TemplateFieldSpec("employee_number", "Employee Number / Employee ID", "TEXT", "e.g. EMP-1042", "Official corporate employee code", true, null, "{\"minLength\":2,\"maxLength\":40}"),
                    new TemplateFieldSpec("department_name", "Department Name", "DROPDOWN", null, "Used for department separation in draws", true, DEFAULT_DEPARTMENT_OPTIONS, null),
                    new TemplateFieldSpec("designation", "Designation", "DROPDOWN", null, "Current role / title (select Other to type custom)", false, DEFAULT_DESIGNATION_OPTIONS, null),
                    new TemplateFieldSpec("place_of_posting", "Place of Posting", "TEXT", "e.g. Mumbai HQ / Indore Plant", "Office / unit location", true, null, null),
                    new TemplateFieldSpec("player_photograph", "Player Photograph", "FILE", null, "Passport-size photo for ID pass (max 5 MB)", false, null, PHOTO_VALIDATION)
            )
    );

    private static final TemplateDefinition SCHOOL_TEMPLATE = new TemplateDefinition(
            "SCHOOL_EVENT",
            "School Competition Registration Pack",
            "Collects student admission number, class, section, school name, parent/guardian emergency contact, and student photo.",
            STANDARD_CORE_FIELDS,
            List.of(
                    new TemplateFieldSpec("admission_number", "Admission Number / Student ID", "TEXT", "e.g. SCH-2026-412", "School roll / admission ID", true, null, "{\"minLength\":2,\"maxLength\":40}"),
                    new TemplateFieldSpec("class_grade", "Class", "DROPDOWN", null, "Current academic standard", true, "[\"Class 4\",\"Class 5\",\"Class 6\",\"Class 7\",\"Class 8\",\"Class 9\",\"Class 10\",\"Class 11\",\"Class 12\"]", null),
                    new TemplateFieldSpec("section", "Section", "TEXT", "e.g. A", "Class section (optional)", false, null, "{\"maxLength\":16}"),
                    new TemplateFieldSpec("school_name", "School Name", "TEXT", "e.g. Delhi Public School", "Used for school separation in Round 1", true, null, null),
                    new TemplateFieldSpec("guardian_contact", "Parent / Guardian Contact Number", "TEXT", "e.g. +91 9876543210", "Required emergency parent contact", true, null, PHONE_VALIDATION),
                    new TemplateFieldSpec("player_photograph", "Player Photograph", "FILE", null, "Student photo (max 5 MB)", false, null, PHOTO_VALIDATION)
            )
    );

    private static final TemplateDefinition COLLEGE_TEMPLATE = new TemplateDefinition(
            "COLLEGE_UNIVERSITY",
            "College / University Competition Pack",
            "Collects university enrollment ID, course, year/semester, department, college name, and player photograph.",
            STANDARD_CORE_FIELDS,
            List.of(
                    new TemplateFieldSpec("enrollment_number", "Enrollment Number / University ID", "TEXT", "e.g. UNIV-2026-8812", "Official college/university registration ID", true, null, "{\"minLength\":2,\"maxLength\":48}"),
                    new TemplateFieldSpec("course", "Course", "TEXT", "e.g. B.Tech / MBA / B.Sc", "Degree or academic program", true, null, null),
                    new TemplateFieldSpec("year_semester", "Year / Semester", "DROPDOWN", null, "Current year or semester", true, "[\"1st Year\",\"2nd Year\",\"3rd Year\",\"4th Year\",\"5th Year\",\"Postgraduate\"]", null),
                    new TemplateFieldSpec("department", "Department", "TEXT", "e.g. Computer Science", "Academic department (used for draw separation)", true, null, null),
                    new TemplateFieldSpec("college_name", "College / University Name", "TEXT", "e.g. COEP Technological University", "Institution represented", true, null, null),
                    new TemplateFieldSpec("player_photograph", "Player Photograph", "FILE", null, "Student ID photograph (max 5 MB)", false, null, PHOTO_VALIDATION)
            )
    );

    private static final TemplateDefinition OPEN_TEMPLATE = new TemplateDefinition(
            "OPEN_STANDARD",
            "Open / Club Tournament Registration Pack",
            "Standard badminton tournament fields capturing city, state, optional club/academy affiliation, and player photo.",
            STANDARD_CORE_FIELDS,
            List.of(
                    new TemplateFieldSpec("city", "City", "TEXT", "e.g. Pune", "Player city", false, null, null),
                    new TemplateFieldSpec("state", "State", "TEXT", "e.g. Maharashtra", "Player state", false, null, null),
                    new TemplateFieldSpec("club_academy", "Club / Academy Name (Optional)", "TEXT", "e.g. Prakash Padukone Academy", "Used for optional same-club draw separation", false, null, null),
                    new TemplateFieldSpec("player_photograph", "Player Photograph", "FILE", null, "Player portrait (max 5 MB)", false, null, PHOTO_VALIDATION)
            )
    );
}
