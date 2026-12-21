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
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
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

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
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
            "TOURNAMENT_SUMMARY", "RESULTS_WINNERS", "PLAYER_LIST", "MATCH_SCHEDULE", "PAYMENTS"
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
                List<String[]> table = extractRows(job.getOrganizationId(), job.getTournamentId(), job.getReportType());
                byte[] bytes = switch (job.getFormat()) {
                    case "PDF" -> renderPdf(job.getReportType(), table);
                    case "XLSX" -> renderXlsx(job.getReportType(), table);
                    default -> renderCsv(table);
                };
                job.setRowCount(Math.max(0, table.size() - 1));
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

    private List<String[]> extractRows(UUID orgId, UUID tournamentId, String reportType) {
        List<String[]> rows = new ArrayList<>();
        switch (reportType) {
            case "PLAYER_LIST" -> {
                rows.add(new String[]{"Code", "Full Name", "Gender", "Club", "Status"});
                List<Map<String, Object>> list = jdbcTemplate.queryForList("""
                        SELECT player_code, full_name, gender, club_name, verification_status
                        FROM players WHERE organization_id = ? ORDER BY full_name ASC
                        """, orgId);
                for (var r : list) {
                    rows.add(new String[]{str(r.get("player_code")), str(r.get("full_name")),
                            str(r.get("gender")), str(r.get("club_name")), str(r.get("verification_status"))});
                }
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
            }
        }
        return rows;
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

    private byte[] renderXlsx(String title, List<String[]> rows) throws Exception {
        try (XSSFWorkbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet(title.length() > 30 ? title.substring(0, 30) : title);
            for (int r = 0; r < rows.size(); r++) {
                Row row = sheet.createRow(r);
                String[] vals = rows.get(r);
                for (int c = 0; c < vals.length; c++) {
                    row.createCell(c).setCellValue(sanitizeFormula(vals[c]));
                }
            }
            wb.write(out);
            return out.toByteArray();
        }
    }

    private byte[] renderPdf(String title, List<String[]> rows) throws Exception {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage(PDRectangle.A4);
            doc.addPage(page);
            PDType1Font bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            PDType1Font regular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);

            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                float y = 780;
                cs.beginText();
                cs.setFont(bold, 16);
                cs.newLineAtOffset(48, y);
                cs.showText("TournamentOS Report: " + sanitizeAscii(title));
                cs.endText();
                y -= 28;

                int limit = Math.min(rows.size(), 42);
                for (int i = 0; i < limit; i++) {
                    String line = String.join(" | ", rows.get(i));
                    if (line.length() > 95) line = line.substring(0, 95) + "...";
                    cs.beginText();
                    cs.setFont(i == 0 ? bold : regular, 10);
                    cs.newLineAtOffset(48, y);
                    cs.showText(sanitizeAscii(line));
                    cs.endText();
                    y -= 16;
                }
            }
            doc.save(out);
            return out.toByteArray();
        }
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
