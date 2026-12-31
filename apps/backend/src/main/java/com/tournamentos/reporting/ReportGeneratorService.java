package com.tournamentos.reporting;

import com.tournamentos.analytics.AdvancedAnalyticsService;
import com.tournamentos.audit.AuditService;
import com.tournamentos.notifications.NotificationService;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.poi.ss.usermodel.BorderStyle;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.HorizontalAlignment;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.VerticalAlignment;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

@Service
public class ReportGeneratorService {

    private static final Set<String> ALLOWED_FORMATS = Set.of("PDF", "XLSX", "CSV");
    private static final Set<String> ALLOWED_TYPES = Set.of(
            "TOURNAMENT_SUMMARY", "PLAYER_TOURNAMENT_SUMMARY", "RESULTS_WINNERS", "PLAYER_LIST", "MATCH_SCHEDULE", "PAYMENTS"
    );

    private final ReportJobRepository repo;
    private final AdvancedAnalyticsService analyticsService;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;
    private final TransactionTemplate txTemplate;

    public ReportGeneratorService(
            ReportJobRepository repo,
            AdvancedAnalyticsService analyticsService,
            NotificationService notificationService,
            AuditService auditService,
            JdbcTemplate jdbcTemplate,
            PlatformTransactionManager txManager
    ) {
        this.repo = repo;
        this.analyticsService = analyticsService;
        this.notificationService = notificationService;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
        this.txTemplate = new TransactionTemplate(txManager);
    }

    public record CreateReportRequest(UUID tournamentId, String reportType, String format) {}

    public record ReportJobDto(
            UUID id,
            UUID tournamentId,
            String reportType,
            String format,
            String status,
            String fileName,
            String contentType,
            int rowCount,
            String summaryJson,
            Instant completedAt,
            Instant createdAt
    ) {}

    public record DownloadPayload(String fileName, String contentType, byte[] bytes) {}

    @Transactional(readOnly = true)
    public List<ReportJobDto> listJobs(UUID orgId) {
        return repo.findByOrganizationIdOrderByCreatedAtDesc(orgId).stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public ReportJobDto getJob(UUID orgId, UUID jobId) {
        ReportJobEntity job = repo.findByIdAndOrganizationId(jobId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report job not found."));
        return toDto(job);
    }

    @Transactional(readOnly = true)
    public DownloadPayload downloadJob(UUID orgId, UUID jobId) {
        ReportJobEntity job = repo.findByIdAndOrganizationId(jobId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report job not found."));
        if (!"COMPLETED".equals(job.getStatus()) || job.getOutputBytes() == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Report file is not ready yet (" + job.getStatus() + ").");
        }
        return new DownloadPayload(job.getFileName(), job.getContentType(), job.getOutputBytes());
    }

    @Transactional
    public ReportJobDto enqueueReport(UUID orgId, UUID actorUserId, CreateReportRequest req) {
        String type = req != null && req.reportType() != null ? req.reportType().trim().toUpperCase(Locale.ROOT) : "TOURNAMENT_SUMMARY";
        String fmt = req != null && req.format() != null ? req.format().trim().toUpperCase(Locale.ROOT) : "CSV";
        if (!ALLOWED_TYPES.contains(type)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported reportType: " + type);
        }
        if (!ALLOWED_FORMATS.contains(fmt)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported format: " + fmt);
        }
        UUID tid = req != null ? req.tournamentId() : null;
        if (tid != null) {
            Integer cnt = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM tournaments WHERE id = ? AND organization_id = ?", Integer.class, tid, orgId);
            if (cnt == null || cnt == 0) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found in organization.");
            }
        }

        String ext = fmt.toLowerCase(Locale.ROOT);
        String contentType = switch (fmt) {
            case "PDF" -> "application/pdf";
            case "XLSX" -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            default -> "text/csv; charset=UTF-8";
        };

        ReportJobEntity job = new ReportJobEntity();
        job.setOrganizationId(orgId);
        job.setTournamentId(tid);
        job.setReportType(type);
        job.setFormat(fmt);
        job.setStatus("PENDING");
        job.setFileName(type.toLowerCase(Locale.ROOT) + "." + ext);
        job.setContentType(contentType);
        job.setCreatedByUserId(actorUserId);
        ReportJobEntity saved = repo.saveAndFlush(job);
        UUID jobId = saved.getId();

        auditService.record(orgId, actorUserId, "REPORT_JOB_QUEUED", "ReportJob", jobId.toString(),
                "{\"type\":\"" + type + "\",\"format\":\"" + fmt + "\"}");

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    CompletableFuture.runAsync(() -> executeJobAsync(jobId));
                }
            });
        } else {
            CompletableFuture.runAsync(() -> executeJobAsync(jobId));
        }
        return toDto(saved);
    }

    public void executeJobAsync(UUID jobId) {
        txTemplate.executeWithoutResult(status -> {
            ReportJobEntity job = repo.findById(jobId).orElse(null);
            if (job == null) return;
            try {
                ReportDataset dataset = extractDataset(job.getOrganizationId(), job.getTournamentId(), job.getReportType());
                byte[] bytes = renderByFormat(job.getFormat(), dataset);
                job.setRowCount(Math.max(0, dataset.rows().size() - 1));
                job.setSummaryJson("{\"rows\":" + job.getRowCount() + ",\"bytes\":" + bytes.length + "}");
                job.setOutputBytes(bytes);
                job.setStatus("COMPLETED");
                job.setCompletedAt(Instant.now());
                repo.saveAndFlush(job);

                notificationService.create(
                        job.getOrganizationId(),
                        job.getCreatedByUserId(),
                        "REPORT",
                        "Report " + job.getReportType() + " Ready",
                        "Your " + job.getFormat() + " report (" + job.getRowCount() + " rows) is ready.",
                        "/app/reports/" + job.getId()
                );
            } catch (Exception ex) {
                job.setStatus("FAILED");
                job.setErrorMessage(ex.getMessage());
                repo.saveAndFlush(job);
            }
        });
    }

    @Transactional(readOnly = true)
    public DownloadPayload exportImmediate(UUID orgId, UUID tournamentId, String reportType, String format) {
        String type = reportType != null ? reportType.trim().toUpperCase(Locale.ROOT) : "PLAYER_TOURNAMENT_SUMMARY";
        String fmt = format != null ? format.trim().toUpperCase(Locale.ROOT) : "PDF";
        if (!ALLOWED_TYPES.contains(type)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported reportType: " + type);
        }
        if (!ALLOWED_FORMATS.contains(fmt)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported format: " + fmt);
        }
        if (tournamentId != null) {
            Integer cnt = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM tournaments WHERE id = ? AND organization_id = ?", Integer.class, tournamentId, orgId);
            if (cnt == null || cnt == 0) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found in organization.");
            }
        }
        try {
            ReportDataset dataset = extractDataset(orgId, tournamentId, type);
            byte[] bytes = renderByFormat(fmt, dataset);
            String ext = fmt.toLowerCase(Locale.ROOT);
            String contentType = switch (fmt) {
                case "PDF" -> "application/pdf";
                case "XLSX" -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
                default -> "text/csv; charset=UTF-8";
            };
            return new DownloadPayload(type.toLowerCase(Locale.ROOT) + "." + ext, contentType, bytes);
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to generate report export: " + ex.getMessage(), ex);
        }
    }

    private byte[] renderByFormat(String fmt, ReportDataset dataset) throws Exception {
        return switch (fmt) {
            case "PDF" -> renderPdf(dataset);
            case "XLSX" -> renderXlsx(dataset);
            default -> renderCsv(dataset.rows());
        };
    }

    private record ReportDataset(
            String reportType,
            String title,
            String orgName,
            String scopeLabel,
            Map<String, String> summaryMetrics,
            List<String[]> rows
    ) {}

    private ReportDataset extractDataset(UUID orgId, UUID tournamentId, String reportType) {
        String orgName = jdbcTemplate.query(
                "SELECT name FROM organizations WHERE id = ?",
                rs -> rs.next() ? rs.getString("name") : "ScoreBracket Organization",
                orgId
        );
        String scopeLabel = "Organization-Wide";
        if (tournamentId != null) {
            String tName = jdbcTemplate.query(
                    "SELECT name FROM tournaments WHERE id = ? AND organization_id = ?",
                    rs -> rs.next() ? rs.getString("name") : null,
                    tournamentId, orgId
            );
            if (tName != null && !tName.isBlank()) {
                scopeLabel = tName;
            }
        }

        List<String[]> rows = new ArrayList<>();
        Map<String, String> metrics = new LinkedHashMap<>();
        String title = switch (reportType) {
            case "PLAYER_TOURNAMENT_SUMMARY" -> "Player Tournament Summary";
            case "PLAYER_LIST" -> "Player Directory";
            case "RESULTS_WINNERS" -> "Results & Podium Standings";
            case "MATCH_SCHEDULE" -> "Match Schedule";
            case "PAYMENTS" -> "Payments Ledger";
            default -> "Tournament Summary";
        };

        switch (reportType) {
            case "PLAYER_TOURNAMENT_SUMMARY" -> {
                rows.add(new String[]{
                        "Reg Code", "Player / Team", "Player Code", "Email", "Phone", "Gender",
                        "Club / City", "Tournament", "Category", "Reg Status", "Check-In",
                        "Played", "Won", "Standing / Award"
                });
                String sql = """
                        SELECT r.registration_code,
                               COALESCE(NULLIF(tm.display_name, ''), STRING_AGG(p.full_name, ' / ' ORDER BY rp.created_at ASC)) AS participant_name,
                               STRING_AGG(p.player_code, ' / ' ORDER BY rp.created_at ASC) AS player_codes,
                               COALESCE(MIN(p.email), '') AS email,
                               COALESCE(MIN(p.phone), '') AS phone,
                               STRING_AGG(p.gender, ' / ' ORDER BY rp.created_at ASC) AS gender,
                               COALESCE(NULLIF(MIN(p.club_name), ''), NULLIF(MIN(p.city), ''), 'Independent') AS club_city,
                               t.name AS tournament_name,
                               c.name AS category_name,
                               r.status AS reg_status,
                               CASE WHEN MAX(ci.id::text) IS NOT NULL THEN 'Checked In' ELSE 'Pending' END AS check_in_status,
                               COALESCE(MAX(st.matches_played), (
                                   SELECT COUNT(*) FROM match_participants mp
                                   JOIN matches m ON m.id = mp.match_id
                                   WHERE mp.registration_id = r.id AND m.status = 'COMPLETED' AND m.is_bye = FALSE
                               ), 0) AS matches_played,
                               COALESCE(MAX(st.matches_won), (
                                   SELECT COUNT(*) FROM matches m
                                   WHERE m.winner_registration_id = r.id AND m.status = 'COMPLETED' AND m.is_bye = FALSE
                               ), 0) AS matches_won,
                               COALESCE(MAX(st.award_label),
                                   CASE WHEN MAX(st.rank_position) IS NOT NULL THEN 'Rank #' || MAX(st.rank_position) ELSE '-' END
                               ) AS standing_award
                        FROM registrations r
                        JOIN tournaments t ON t.id = r.tournament_id
                        JOIN tournament_categories c ON c.id = r.category_id
                        JOIN registration_participants rp ON rp.registration_id = r.id AND rp.active_flag = TRUE
                        JOIN players p ON p.id = rp.player_id
                        LEFT JOIN teams tm ON tm.id = r.team_id
                        LEFT JOIN check_in_records ci ON ci.registration_id = r.id
                        LEFT JOIN standings st ON st.registration_id = r.id AND st.category_id = r.category_id
                        WHERE r.organization_id = ? AND p.deleted_at IS NULL
                        """ + (tournamentId != null ? " AND r.tournament_id = ? " : "") + """
                        GROUP BY r.id, r.registration_code, tm.display_name, t.name, t.start_date, c.name, c.sort_order, r.status, r.created_at
                        ORDER BY t.start_date DESC NULLS LAST, c.sort_order ASC, participant_name ASC
                        """;
                List<Map<String, Object>> list = tournamentId != null
                        ? jdbcTemplate.queryForList(sql, orgId, tournamentId)
                        : jdbcTemplate.queryForList(sql, orgId);
                long approved = 0;
                long checkedIn = 0;
                long totalPlayed = 0;
                long totalWins = 0;
                for (var r : list) {
                    String regStatus = str(r.get("reg_status"));
                    String ci = str(r.get("check_in_status"));
                    long played = num(r.get("matches_played"));
                    long won = num(r.get("matches_won"));
                    if ("APPROVED".equalsIgnoreCase(regStatus)) approved++;
                    if ("Checked In".equalsIgnoreCase(ci)) checkedIn++;
                    totalPlayed += played;
                    totalWins += won;
                    rows.add(new String[]{
                            str(r.get("registration_code")),
                            str(r.get("participant_name")),
                            str(r.get("player_codes")),
                            str(r.get("email")),
                            str(r.get("phone")),
                            str(r.get("gender")),
                            str(r.get("club_city")),
                            str(r.get("tournament_name")),
                            str(r.get("category_name")),
                            regStatus,
                            ci,
                            String.valueOf(played),
                            String.valueOf(won),
                            str(r.get("standing_award"))
                    });
                }
                metrics.put("Total Entries", String.valueOf(list.size()));
                metrics.put("Approved Entries", String.valueOf(approved));
                metrics.put("Checked-In", String.valueOf(checkedIn));
                metrics.put("Matches Played", String.valueOf(totalPlayed));
                metrics.put("Matches Won", String.valueOf(totalWins));
            }
            case "PLAYER_LIST" -> {
                rows.add(new String[]{"Code", "Full Name", "Gender", "Club", "Status"});
                List<Map<String, Object>> list = jdbcTemplate.queryForList("""
                        SELECT player_code, full_name, gender, club_name, verification_status
                        FROM players WHERE organization_id = ? AND deleted_at IS NULL ORDER BY full_name ASC
                        """, orgId);
                long verified = 0;
                for (var r : list) {
                    String vs = str(r.get("verification_status"));
                    if ("VERIFIED".equalsIgnoreCase(vs)) verified++;
                    rows.add(new String[]{str(r.get("player_code")), str(r.get("full_name")),
                            str(r.get("gender")), str(r.get("club_name")), vs});
                }
                metrics.put("Total Players", String.valueOf(list.size()));
                metrics.put("Verified Players", String.valueOf(verified));
            }
            case "RESULTS_WINNERS" -> {
                rows.add(new String[]{"Category", "Rank", "Award", "Participant", "Played", "Won", "Lost"});
                String sql = """
                        SELECT c.name AS cat, s.rank_position, s.award_label, s.participant_name, s.matches_played, s.matches_won, s.matches_lost
                        FROM standings s
                        JOIN tournament_categories c ON c.id = s.category_id
                        WHERE s.organization_id = ?
                        """ + (tournamentId != null ? " AND s.tournament_id = ? " : "") + " ORDER BY c.sort_order ASC, s.rank_position ASC";
                List<Map<String, Object>> list = tournamentId != null
                        ? jdbcTemplate.queryForList(sql, orgId, tournamentId)
                        : jdbcTemplate.queryForList(sql, orgId);
                for (var r : list) {
                    rows.add(new String[]{str(r.get("cat")), str(r.get("rank_position")), str(r.get("award_label")),
                            str(r.get("participant_name")), str(r.get("matches_played")), str(r.get("matches_won")), str(r.get("matches_lost"))});
                }
                metrics.put("Ranked Entries", String.valueOf(list.size()));
            }
            case "MATCH_SCHEDULE" -> {
                rows.add(new String[]{"Match Code", "Round", "Status", "Score", "Court", "Scheduled Start"});
                String sql = """
                        SELECT m.match_code, m.round_name, m.status, m.score_summary, ct.name AS court_name, ms.scheduled_start
                        FROM matches m
                        LEFT JOIN match_schedules ms ON ms.match_id = m.id AND ms.status <> 'CANCELLED'
                        LEFT JOIN courts ct ON ct.id = ms.court_id
                        WHERE m.organization_id = ? AND m.is_bye = FALSE
                        """ + (tournamentId != null ? " AND m.tournament_id = ? " : "") + " ORDER BY m.round_number ASC, m.match_order ASC";
                List<Map<String, Object>> list = tournamentId != null
                        ? jdbcTemplate.queryForList(sql, orgId, tournamentId)
                        : jdbcTemplate.queryForList(sql, orgId);
                for (var r : list) {
                    rows.add(new String[]{str(r.get("match_code")), str(r.get("round_name")), str(r.get("status")),
                            str(r.get("score_summary")), str(r.get("court_name")), str(r.get("scheduled_start"))});
                }
                metrics.put("Total Matches", String.valueOf(list.size()));
            }
            case "PAYMENTS" -> {
                rows.add(new String[]{"Order ID", "Domain", "Payer", "Amount Minor", "Currency", "Status"});
                List<Map<String, Object>> list = jdbcTemplate.queryForList("""
                        SELECT id, domain, payer_name, amount_minor, currency, status
                        FROM payment_orders WHERE organization_id = ? ORDER BY created_at DESC
                        """, orgId);
                for (var r : list) {
                    rows.add(new String[]{str(r.get("id")), str(r.get("domain")), str(r.get("payer_name")),
                            str(r.get("amount_minor")), str(r.get("currency")), str(r.get("status"))});
                }
                metrics.put("Payment Orders", String.valueOf(list.size()));
            }
            default -> {
                AdvancedAnalyticsService.AnalyticsDashboardDto a = analyticsService.getAnalytics(orgId, tournamentId);
                rows.add(new String[]{"Metric", "Value"});
                rows.add(new String[]{"Scope", a.scopeTitle()});
                rows.add(new String[]{"Total Tournaments", String.valueOf(a.totalTournaments())});
                rows.add(new String[]{"Total Registrations", String.valueOf(a.totalRegistrations())});
                rows.add(new String[]{"Total Matches", String.valueOf(a.totalMatches())});
                rows.add(new String[]{"Completed Matches", String.valueOf(a.completedMatches())});
                rows.add(new String[]{"Completion Rate (%)", String.valueOf(a.completionRatePct())});
                rows.add(new String[]{"Certificates Issued", String.valueOf(a.certificatesIssued())});
                rows.add(new String[]{"Entry Fee Collections (Minor)", String.valueOf(a.collectionMinor())});
                for (var cb : a.categoryBreakdown()) {
                    rows.add(new String[]{
                            "Category: " + cb.name() + " (" + cb.code() + ")",
                            cb.registrations() + "/" + cb.maxEntries() + " entries · " + cb.completedMatches() + "/" + cb.matches() + " matches done"
                    });
                }
                metrics.put("Tournaments", String.valueOf(a.totalTournaments()));
                metrics.put("Registrations", String.valueOf(a.totalRegistrations()));
                metrics.put("Completion", a.completionRatePct() + "%");
                metrics.put("Certificates", String.valueOf(a.certificatesIssued()));
            }
        }
        return new ReportDataset(reportType, title, orgName, scopeLabel, metrics, rows);
    }

    public static String sanitizeFormula(String v) {
        if (v == null) return "";
        if (!v.isEmpty() && "=+-@\t\r".indexOf(v.charAt(0)) >= 0) {
            return "'" + v;
        }
        return v;
    }

    private byte[] renderCsv(List<String[]> rows) {
        StringBuilder sb = new StringBuilder();
        for (String[] row : rows) {
            for (int i = 0; i < row.length; i++) {
                if (i > 0) sb.append(',');
                String safe = sanitizeFormula(row[i]).replace("\"", "\"\"");
                sb.append('"').append(safe).append('"');
            }
            sb.append('\n');
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private byte[] renderXlsx(ReportDataset dataset) throws Exception {
        List<String[]> rows = dataset.rows();
        try (XSSFWorkbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            String sheetName = dataset.reportType().length() > 30
                    ? dataset.reportType().substring(0, 30) : dataset.reportType();
            Sheet sheet = wb.createSheet(sheetName);

            Font headerFont = wb.createFont();
            headerFont.setBold(true);
            headerFont.setColor(IndexedColors.WHITE.getIndex());
            headerFont.setFontHeightInPoints((short) 10);

            CellStyle headerStyle = wb.createCellStyle();
            headerStyle.setFillForegroundColor(IndexedColors.DARK_BLUE.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            headerStyle.setFont(headerFont);
            headerStyle.setAlignment(HorizontalAlignment.LEFT);
            headerStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            headerStyle.setBorderBottom(BorderStyle.THIN);

            CellStyle evenStyle = wb.createCellStyle();
            evenStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            evenStyle.setBorderBottom(BorderStyle.HAIR);
            evenStyle.setBottomBorderColor(IndexedColors.GREY_25_PERCENT.getIndex());

            CellStyle oddStyle = wb.createCellStyle();
            oddStyle.setFillForegroundColor(IndexedColors.LIGHT_CORNFLOWER_BLUE.getIndex());
            oddStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            oddStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            oddStyle.setBorderBottom(BorderStyle.HAIR);
            oddStyle.setBottomBorderColor(IndexedColors.GREY_25_PERCENT.getIndex());

            int colCount = rows.isEmpty() ? 1 : rows.get(0).length;
            for (int r = 0; r < rows.size(); r++) {
                Row row = sheet.createRow(r);
                row.setHeightInPoints(r == 0 ? 24f : 19f);
                String[] vals = rows.get(r);
                for (int c = 0; c < vals.length; c++) {
                    Cell cell = row.createCell(c);
                    cell.setCellValue(sanitizeFormula(vals[c]));
                    cell.setCellStyle(r == 0 ? headerStyle : (r % 2 == 0 ? oddStyle : evenStyle));
                }
            }

            if (!rows.isEmpty()) {
                sheet.createFreezePane(0, 1);
                if (colCount > 0) {
                    sheet.setAutoFilter(new CellRangeAddress(0, Math.max(0, rows.size() - 1), 0, colCount - 1));
                }
                for (int c = 0; c < colCount; c++) {
                    sheet.autoSizeColumn(c);
                    int w = sheet.getColumnWidth(c) + 700;
                    sheet.setColumnWidth(c, Math.max(3200, Math.min(w, 12500)));
                }
            }

            // Secondary Summary Sheet for executive overview & export provenance
            Sheet summary = wb.createSheet("Summary Overview");
            Font titleFont = wb.createFont();
            titleFont.setBold(true);
            titleFont.setFontHeightInPoints((short) 13);
            titleFont.setColor(IndexedColors.DARK_BLUE.getIndex());
            CellStyle titleStyle = wb.createCellStyle();
            titleStyle.setFont(titleFont);

            int sr = 0;
            Row r0 = summary.createRow(sr++);
            Cell c0 = r0.createCell(0);
            c0.setCellValue("ScoreBracket · " + dataset.title());
            c0.setCellStyle(titleStyle);

            summary.createRow(sr++).createCell(0).setCellValue("Organization: " + dataset.orgName());
            summary.createRow(sr++).createCell(0).setCellValue("Tournament Scope: " + dataset.scopeLabel());
            summary.createRow(sr++).createCell(0).setCellValue(
                    "Generated (UTC): " + DateTimeFormatter.ofPattern("dd MMM yyyy HH:mm", Locale.ENGLISH)
                            .withZone(ZoneOffset.UTC).format(Instant.now())
            );
            sr++;
            Row mh = summary.createRow(sr++);
            Cell mhc1 = mh.createCell(0);
            mhc1.setCellValue("Summary Metric");
            mhc1.setCellStyle(headerStyle);
            Cell mhc2 = mh.createCell(1);
            mhc2.setCellValue("Value");
            mhc2.setCellStyle(headerStyle);

            for (var entry : dataset.summaryMetrics().entrySet()) {
                Row mr = summary.createRow(sr++);
                mr.createCell(0).setCellValue(entry.getKey());
                mr.createCell(1).setCellValue(entry.getValue());
            }
            summary.autoSizeColumn(0);
            summary.autoSizeColumn(1);
            summary.setColumnWidth(0, Math.max(6000, summary.getColumnWidth(0) + 600));
            summary.setColumnWidth(1, Math.max(5000, summary.getColumnWidth(1) + 600));

            wb.write(out);
            return out.toByteArray();
        }
    }

    private byte[] renderPdf(ReportDataset dataset) throws Exception {
        List<String[]> rows = dataset.rows();
        String[] headers = rows.isEmpty() ? new String[]{"Summary"} : rows.get(0);
        boolean landscape = headers.length > 4;
        PDRectangle pageRect = landscape
                ? new PDRectangle(PDRectangle.A4.getHeight(), PDRectangle.A4.getWidth())
                : PDRectangle.A4;

        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDType1Font bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            PDType1Font regular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);

            float margin = 32f;
            float pageW = pageRect.getWidth();
            float pageH = pageRect.getHeight();
            float tableW = pageW - margin * 2f;
            float[] colWidths = computeColumnWidths(headers, rows, tableW);

            String generatedText = DateTimeFormatter.ofPattern("dd MMM yyyy HH:mm 'UTC'", Locale.ENGLISH)
                    .withZone(ZoneOffset.UTC).format(Instant.now());

            int dataStart = rows.size() > 1 ? 1 : 0;
            int idx = dataStart;
            List<PDPage> pages = new ArrayList<>();
            boolean firstPage = true;

            do {
                PDPage page = new PDPage(pageRect);
                doc.addPage(page);
                pages.add(page);

                try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                    float y = pageH - margin;

                    // Header Band
                    cs.setNonStrokingColor(new Color(20, 36, 58));
                    cs.addRect(margin, y - 46f, tableW, 46f);
                    cs.fill();

                    drawPdfText(cs, bold, 13.5f, Color.WHITE, margin + 12f, y - 20f,
                            "ScoreBracket — " + sanitizeAscii(dataset.title()));
                    drawPdfText(cs, regular, 8.5f, new Color(203, 213, 225), margin + 12f, y - 35f,
                            sanitizeAscii(dataset.orgName() + "  |  Scope: " + dataset.scopeLabel() + "  |  " + generatedText));
                    y -= 56f;

                    // KPI Summary Bar on first page
                    if (firstPage && !dataset.summaryMetrics().isEmpty()) {
                        int mCount = dataset.summaryMetrics().size();
                        float boxW = tableW / Math.max(1, mCount);
                        cs.setNonStrokingColor(new Color(239, 246, 255));
                        cs.addRect(margin, y - 34f, tableW, 34f);
                        cs.fill();
                        cs.setStrokingColor(new Color(191, 219, 254));
                        cs.setLineWidth(0.8f);
                        cs.addRect(margin, y - 34f, tableW, 34f);
                        cs.stroke();

                        int mi = 0;
                        for (var entry : dataset.summaryMetrics().entrySet()) {
                            float bx = margin + mi * boxW + 8f;
                            drawPdfText(cs, regular, 7.5f, new Color(71, 85, 105), bx, y - 13f, sanitizeAscii(entry.getKey()));
                            drawPdfText(cs, bold, 10f, new Color(20, 36, 58), bx, y - 27f, sanitizeAscii(entry.getValue()));
                            mi++;
                        }
                        y -= 44f;
                    }

                    // Table Header
                    float headerH = 22f;
                    cs.setNonStrokingColor(new Color(30, 58, 95));
                    cs.addRect(margin, y - headerH, tableW, headerH);
                    cs.fill();

                    float cx = margin;
                    for (int c = 0; c < headers.length; c++) {
                        String cellText = fitText(bold, 7.5f, sanitizeAscii(headers[c]), colWidths[c] - 6f);
                        drawPdfText(cs, bold, 7.5f, Color.WHITE, cx + 3f, y - 14.5f, cellText);
                        cx += colWidths[c];
                    }
                    y -= headerH;

                    float rowH = 18f;
                    float bottomLimit = margin + 24f;
                    if (rows.size() <= 1) {
                        cs.setNonStrokingColor(new Color(248, 250, 252));
                        cs.addRect(margin, y - 24f, tableW, 24f);
                        cs.fill();
                        drawPdfText(cs, regular, 9f, new Color(100, 116, 139), margin + 10f, y - 15f,
                                "No records matched this report scope.");
                        idx = rows.size();
                    } else {
                        int rowOnPage = 0;
                        while (idx < rows.size() && (y - rowH) >= bottomLimit) {
                            String[] row = rows.get(idx);
                            if (rowOnPage % 2 == 1) {
                                cs.setNonStrokingColor(new Color(248, 250, 252));
                                cs.addRect(margin, y - rowH, tableW, rowH);
                                cs.fill();
                            }
                            cs.setStrokingColor(new Color(226, 232, 240));
                            cs.setLineWidth(0.5f);
                            cs.moveTo(margin, y - rowH);
                            cs.lineTo(margin + tableW, y - rowH);
                            cs.stroke();

                            float rx = margin;
                            for (int c = 0; c < headers.length; c++) {
                                String raw = c < row.length ? sanitizeAscii(row[c]) : "";
                                String fitted = fitText(regular, 7.5f, raw, colWidths[c] - 6f);
                                drawPdfText(cs, regular, 7.5f, new Color(23, 32, 51), rx + 3f, y - 12.5f, fitted);
                                rx += colWidths[c];
                            }
                            y -= rowH;
                            idx++;
                            rowOnPage++;
                        }
                    }

                    // Page Footer
                    drawPdfText(cs, regular, 8f, new Color(100, 116, 139), margin, margin - 10f,
                            "ScoreBracket Official Export  ·  Page " + pages.size());
                }
                firstPage = false;
            } while (idx < rows.size());

            doc.save(out);
            return out.toByteArray();
        }
    }

    private static float[] computeColumnWidths(String[] headers, List<String[]> rows, float tableW) {
        int cols = headers.length;
        float[] weights = new float[cols];
        float sum = 0f;
        int sampleLimit = Math.min(rows.size(), 40);
        for (int c = 0; c < cols; c++) {
            int maxLen = headers[c] != null ? headers[c].length() : 6;
            for (int r = 1; r < sampleLimit; r++) {
                String[] row = rows.get(r);
                if (c < row.length && row[c] != null) {
                    maxLen = Math.max(maxLen, Math.min(28, row[c].length()));
                }
            }
            weights[c] = Math.max(6f, maxLen);
            sum += weights[c];
        }
        float[] widths = new float[cols];
        for (int c = 0; c < cols; c++) {
            widths[c] = tableW * (weights[c] / Math.max(1f, sum));
        }
        return widths;
    }

    private static String fitText(PDType1Font font, float size, String text, float maxWidth) {
        if (text == null || text.isEmpty() || maxWidth <= 8f) return "";
        try {
            if (font.getStringWidth(text) / 1000f * size <= maxWidth) return text;
            String t = text;
            while (t.length() > 1 && font.getStringWidth(t + "..") / 1000f * size > maxWidth) {
                t = t.substring(0, t.length() - 1);
            }
            return t.length() <= 1 ? t : t + "..";
        } catch (Exception ex) {
            return text.length() > 18 ? text.substring(0, 16) + ".." : text;
        }
    }

    private static void drawPdfText(
            PDPageContentStream cs, PDType1Font font, float size, Color color, float x, float y, String text
    ) throws Exception {
        cs.beginText();
        cs.setFont(font, size);
        cs.setNonStrokingColor(color);
        cs.newLineAtOffset(x, y);
        cs.showText(text != null ? text : "");
        cs.endText();
    }

    private static long num(Object o) {
        return o instanceof Number n ? n.longValue() : 0L;
    }

    private static String sanitizeAscii(String s) {
        return s == null ? "" : s.replaceAll("[^\\x20-\\x7E]", " ");
    }

    private static String str(Object o) {
        return o == null ? "" : String.valueOf(o);
    }

    private ReportJobDto toDto(ReportJobEntity e) {
        return new ReportJobDto(e.getId(), e.getTournamentId(), e.getReportType(), e.getFormat(),
                e.getStatus(), e.getFileName(), e.getContentType(), e.getRowCount(),
                e.getSummaryJson(), e.getCompletedAt(), e.getCreatedAt());
    }
}
