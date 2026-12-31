package com.tournamentos.draws;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/**
 * Generates professional print-ready A4/A3 Draw & Bracket PDF sheets via Apache PDFBox 3.x
 * from persisted tournament, category, draw, match, and schedule records.
 */
public final class DrawPdfGenerator {

    private static final Color NAVY = new Color(20, 36, 58);
    private static final Color BLUE = new Color(37, 99, 235);
    private static final Color TEAL = new Color(20, 184, 166);
    private static final Color SLATE_DARK = new Color(23, 32, 51);
    private static final Color SLATE_MUTED = new Color(100, 116, 139);
    private static final Color BORDER = new Color(203, 213, 225);
    private static final Color BG_SOFT = new Color(245, 247, 250);
    private static final Color BG_BYE = new Color(254, 249, 195);

    private static final DateTimeFormatter TS_FMT = DateTimeFormatter.ofPattern("dd MMM yyyy, HH:mm")
            .withZone(ZoneId.systemDefault());

    private DrawPdfGenerator() {}

    public record ScheduleInfo(String courtName, String scheduledWindow) {}

    public record CategoryDrawPdfSection(
            String categoryName,
            String discipline,
            String matchFormat,
            int totalRegistered,
            int approvedParticipants,
            int seededCount,
            int byeCount,
            DrawService.DrawViewDto draw,
            Map<UUID, ScheduleInfo> scheduleByMatchId
    ) {}

    public record TournamentDrawPdfSpec(
            String organizationName,
            String tournamentName,
            String venueText,
            String dateRangeText,
            String pageSize,
            byte[] orgLogoBytes,
            byte[] tournamentLogoBytes,
            List<CategoryDrawPdfSection> sections
    ) {}

    public static byte[] generatePdf(TournamentDrawPdfSpec spec) {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            boolean useA3 = "A3".equalsIgnoreCase(spec.pageSize());
            PDRectangle base = useA3 ? PDRectangle.A3 : PDRectangle.A4;
            PDRectangle landscape = new PDRectangle(base.getHeight(), base.getWidth());
            PDRectangle portrait = base;

            PDType1Font bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            PDType1Font regular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);

            List<PDPage> createdPages = new ArrayList<>();
            List<String> pageSubtitles = new ArrayList<>();

            if (spec.sections().isEmpty()) {
                PDPage emptyPage = new PDPage(portrait);
                doc.addPage(emptyPage);
                try (PDPageContentStream cs = new PDPageContentStream(doc, emptyPage)) {
                    drawHeader(doc, cs, portrait, bold, regular, spec, "No Draw Generated Yet", "—");
                    drawText(cs, bold, 13, SLATE_DARK, 40, portrait.getHeight() - 180,
                            "No saved draws were found for the selected tournament/category scope.");
                    drawText(cs, regular, 10, SLATE_MUTED, 40, portrait.getHeight() - 200,
                            "Generate a Knockout, Round Robin, or Group-to-Knockout draw in ScoreBracket first.");
                }
                createdPages.add(emptyPage);
                pageSubtitles.add(spec.tournamentName());
            } else {
                for (CategoryDrawPdfSection sec : spec.sections()) {
                    DrawService.DrawViewDto draw = sec.draw();
                    List<DrawService.DrawMatchDto> koMatches = draw.matches().stream()
                            .filter(m -> "MAIN".equalsIgnoreCase(m.bracketStage()) && m.groupId() == null)
                            .sorted(Comparator.comparingInt(DrawService.DrawMatchDto::roundNumber)
                                    .thenComparingInt(DrawService.DrawMatchDto::matchOrder))
                            .toList();

                    if (!koMatches.isEmpty()) {
                        renderKnockoutBracketPages(doc, landscape, bold, regular, spec, sec, koMatches, createdPages, pageSubtitles);
                    }

                    List<DrawService.DrawMatchDto> plateMatches = draw.matches().stream()
                            .filter(m -> "PLATE".equalsIgnoreCase(m.bracketStage()))
                            .sorted(Comparator.comparingInt(DrawService.DrawMatchDto::roundNumber)
                                    .thenComparingInt(DrawService.DrawMatchDto::matchOrder))
                            .toList();
                    if (!plateMatches.isEmpty()) {
                        renderKnockoutBracketPages(doc, landscape, bold, regular, spec, sec, plateMatches, createdPages, pageSubtitles);
                    }

                    if (!draw.groups().isEmpty() || koMatches.isEmpty()) {
                        List<DrawService.DrawMatchDto> tableMatches = draw.matches().stream()
                                .filter(m -> m.groupId() != null || koMatches.isEmpty())
                                .sorted(Comparator.comparingInt(DrawService.DrawMatchDto::roundNumber)
                                        .thenComparingInt(DrawService.DrawMatchDto::matchOrder))
                                .toList();
                        renderFixturesAndGroupsPages(doc, portrait, bold, regular, spec, sec, tableMatches, createdPages, pageSubtitles);
                    }
                }
            }

            // Stamp consistent footer page numbers across all pages
            String generatedAt = TS_FMT.format(Instant.now());
            int totalPages = createdPages.size();
            for (int i = 0; i < totalPages; i++) {
                PDPage page = createdPages.get(i);
                PDRectangle rect = page.getMediaBox();
                try (PDPageContentStream cs = new PDPageContentStream(doc, page, PDPageContentStream.AppendMode.APPEND, true)) {
                    float w = rect.getWidth();
                    cs.setStrokingColor(BORDER);
                    cs.setLineWidth(0.7f);
                    cs.moveTo(32, 34);
                    cs.lineTo(w - 32, 34);
                    cs.stroke();
                    drawText(cs, regular, 8, SLATE_MUTED, 32, 20,
                            sanitize(spec.organizationName()) + "  ·  " + sanitize(pageSubtitles.get(i))
                                    + "  ·  Official ScoreBracket Draw Sheet (Generated " + generatedAt + ")");
                    drawRightText(cs, bold, 8, NAVY, w - 32, 20, "Page " + (i + 1) + " of " + totalPages);
                }
            }

            doc.save(out);
            return out.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Failed generating draw PDF: " + ex.getMessage(), ex);
        }
    }

    private static void renderKnockoutBracketPages(
            PDDocument doc,
            PDRectangle pageSize,
            PDType1Font bold,
            PDType1Font regular,
            TournamentDrawPdfSpec spec,
            CategoryDrawPdfSection sec,
            List<DrawService.DrawMatchDto> matches,
            List<PDPage> createdPages,
            List<String> pageSubtitles
    ) throws IOException {
        Map<Integer, List<DrawService.DrawMatchDto>> byRound = new LinkedHashMap<>();
        for (DrawService.DrawMatchDto m : matches) {
            byRound.computeIfAbsent(m.roundNumber(), k -> new ArrayList<>()).add(m);
        }
        List<Integer> rounds = new ArrayList<>(byRound.keySet());
        rounds.sort(Integer::compareTo);
        if (rounds.isEmpty()) return;

        int r1Count = byRound.get(rounds.get(0)).size();
        int maxR1PerPage = pageSize.getHeight() > 750 ? 12 : 8; // 12 matches fit A3 landscape, 8 fit A4 landscape
        int totalChunks = Math.max(1, (int) Math.ceil(r1Count / (double) maxR1PerPage));

        for (int chunk = 0; chunk < totalChunks; chunk++) {
            PDPage page = new PDPage(pageSize);
            doc.addPage(page);
            createdPages.add(page);
            String stageLabel = matches.get(0).bracketStage();
            String sub = sec.categoryName() + " (" + sec.discipline() + ") · " + stageLabel + " Bracket"
                    + (totalChunks > 1 ? " · Section " + (chunk + 1) + "/" + totalChunks : "");
            pageSubtitles.add(sub);

            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                float w = pageSize.getWidth();
                float h = pageSize.getHeight();
                drawHeader(doc, cs, pageSize, bold, regular, spec, sec.categoryName() + " — " + sec.matchFormat() + " (" + stageLabel + ")",
                        "Draw: " + sec.draw().format() + "  ·  Approved: " + sec.approvedParticipants()
                                + "  ·  Seeds: " + sec.seededCount() + "  ·  BYEs: " + sec.byeCount()
                                + "  ·  v" + sec.draw().versionNumber() + " (" + sec.draw().status() + ")");

                float left = 32;
                float top = h - 130;
                float bottom = 48;
                float availW = w - 64;
                float availH = top - bottom;
                int cols = rounds.size();
                float gapX = Math.max(14, Math.min(26, availW * 0.03f));
                float boxW = Math.min(185, (availW - gapX * Math.max(0, cols - 1)) / Math.max(1, cols));

                Map<UUID, float[]> boxBounds = new LinkedHashMap<>();
                for (int c = 0; c < cols; c++) {
                    int rNum = rounds.get(c);
                    List<DrawService.DrawMatchDto> allR = byRound.get(rNum);
                    int chunkSpan = Math.max(1, (int) Math.ceil(allR.size() / (double) totalChunks));
                    int from = Math.min(allR.size(), chunk * chunkSpan);
                    int to = Math.min(allR.size(), from + chunkSpan);
                    List<DrawService.DrawMatchDto> slice = allR.subList(from, to);

                    float colX = left + c * (boxW + gapX);
                    String rTitle = allR.isEmpty() ? "Round " + rNum : allR.get(0).roundName();
                    drawText(cs, bold, 8.5f, BLUE, colX, top + 6, sanitize(rTitle));

                    int count = Math.max(1, slice.size());
                    float slotH = availH / count;
                    float boxH = Math.min(44, Math.max(26, slotH - 6));

                    for (int idx = 0; idx < slice.size(); idx++) {
                        DrawService.DrawMatchDto m = slice.get(idx);
                        float centerY = top - (idx + 0.5f) * slotH;
                        float boxY = centerY - boxH / 2f;
                        boxBounds.put(m.id(), new float[]{colX, boxY, boxW, boxH, centerY});

                        ScheduleInfo sch = sec.scheduleByMatchId().get(m.id());
                        drawMatchBox(cs, bold, regular, colX, boxY, boxW, boxH, m, sch);
                    }
                }

                // Connecting bracket lines between adjacent rounds
                cs.setStrokingColor(new Color(148, 163, 184));
                cs.setLineWidth(0.9f);
                for (DrawService.DrawMatchDto m : matches) {
                    if (m.nextMatchId() == null) continue;
                    float[] src = boxBounds.get(m.id());
                    float[] dst = boxBounds.get(m.nextMatchId());
                    if (src != null && dst != null) {
                        float x1 = src[0] + src[2];
                        float y1 = src[4];
                        float x2 = dst[0];
                        float y2 = dst[4];
                        float midX = (x1 + x2) / 2f;
                        cs.moveTo(x1, y1);
                        cs.lineTo(midX, y1);
                        cs.lineTo(midX, y2);
                        cs.lineTo(x2, y2);
                        cs.stroke();
                    }
                }
            }
        }
    }

    private static void drawMatchBox(
            PDPageContentStream cs,
            PDType1Font bold,
            PDType1Font regular,
            float x, float y, float w, float h,
            DrawService.DrawMatchDto m,
            ScheduleInfo sch
    ) throws IOException {
        cs.setNonStrokingColor(m.bye() ? BG_BYE : Color.WHITE);
        cs.addRect(x, y, w, h);
        cs.fill();
        cs.setStrokingColor(BORDER);
        cs.setLineWidth(0.8f);
        cs.addRect(x, y, w, h);
        cs.stroke();

        // Top mini strip for Match code & Court/Time
        float stripH = 10f;
        cs.setNonStrokingColor(BG_SOFT);
        cs.addRect(x + 0.5f, y + h - stripH, w - 1f, stripH - 0.5f);
        cs.fill();
        String rightMeta = sch != null && sch.courtName() != null
                ? sch.courtName() + (m.scoreSummary() != null ? " · " + m.scoreSummary() : "")
                : (m.scoreSummary() != null ? m.scoreSummary() : m.status());
        drawText(cs, bold, 6.2f, BLUE, x + 4, y + h - 7.8f, sanitize(m.matchCode()));
        drawRightText(cs, regular, 6f, SLATE_MUTED, x + w - 4, y + h - 7.8f, truncate(sanitize(rightMeta), 26));

        // Middle divider
        float midY = y + (h - stripH) / 2f;
        cs.setStrokingColor(new Color(226, 232, 240));
        cs.moveTo(x, midY);
        cs.lineTo(x + w, midY);
        cs.stroke();

        List<DrawService.ParticipantSlotDto> ps = m.participants();
        DrawService.ParticipantSlotDto s1 = ps.size() >= 1 ? ps.get(0) : null;
        DrawService.ParticipantSlotDto s2 = ps.size() >= 2 ? ps.get(1) : null;

        drawSlotLine(cs, bold, regular, x + 4, midY + ((h - stripH) / 4f) - 2.5f, w - 8, s1, m.winnerRegistrationId());
        drawSlotLine(cs, bold, regular, x + 4, y + ((h - stripH) / 4f) - 2.5f, w - 8, s2, m.winnerRegistrationId());
    }

    private static void drawSlotLine(
            PDPageContentStream cs, PDType1Font bold, PDType1Font regular,
            float x, float y, float maxW,
            DrawService.ParticipantSlotDto slot, UUID winnerRegId
    ) throws IOException {
        if (slot == null) {
            drawText(cs, regular, 7.2f, SLATE_MUTED, x, y, "TBD");
            return;
        }
        boolean isWinner = winnerRegId != null && winnerRegId.equals(slot.registrationId());
        String seedPrefix = slot.seedNumber() != null ? "[" + slot.seedNumber() + "] " : "";
        String label = slot.bye() ? "BYE" : seedPrefix + slot.displayName();
        Color txtColor = slot.bye() ? SLATE_MUTED : (isWinner ? new Color(22, 163, 74) : SLATE_DARK);
        PDType1Font font = isWinner || slot.seedNumber() != null ? bold : regular;
        int maxChars = Math.max(16, (int) (maxW / 3.9f));
        drawText(cs, font, 7.2f, txtColor, x, y, truncate(sanitize(label), maxChars));
    }

    private static void renderFixturesAndGroupsPages(
            PDDocument doc,
            PDRectangle pageSize,
            PDType1Font bold,
            PDType1Font regular,
            TournamentDrawPdfSpec spec,
            CategoryDrawPdfSection sec,
            List<DrawService.DrawMatchDto> matches,
            List<PDPage> createdPages,
            List<String> pageSubtitles
    ) throws IOException {
        PDPage page = new PDPage(pageSize);
        doc.addPage(page);
        createdPages.add(page);
        String sub = sec.categoryName() + " (" + sec.discipline() + ") · Fixtures & Standings";
        pageSubtitles.add(sub);

        PDPageContentStream cs = new PDPageContentStream(doc, page);
        float w = pageSize.getWidth();
        float h = pageSize.getHeight();
        drawHeader(doc, cs, pageSize, bold, regular, spec, sec.categoryName() + " — " + sec.draw().format(),
                "Total Registered: " + sec.totalRegistered() + "  ·  Approved: " + sec.approvedParticipants()
                        + "  ·  Seeds: " + sec.seededCount() + "  ·  BYEs: " + sec.byeCount());

        float y = h - 134;

        // Groups grid if present
        if (!sec.draw().groups().isEmpty()) {
            drawText(cs, bold, 10, NAVY, 32, y, "Group Allocations");
            y -= 14;
            for (DrawService.GroupDto grp : sec.draw().groups()) {
                if (y < 90) {
                    cs.close();
                    page = new PDPage(pageSize);
                    doc.addPage(page);
                    createdPages.add(page);
                    pageSubtitles.add(sub);
                    cs = new PDPageContentStream(doc, page);
                    drawHeader(doc, cs, pageSize, bold, regular, spec, sec.categoryName() + " (Continued)", "");
                    y = h - 134;
                }
                String membersStr = String.join(", ", grp.members());
                cs.setNonStrokingColor(BG_SOFT);
                cs.addRect(32, y - 16, w - 64, 22);
                cs.fill();
                drawText(cs, bold, 8.5f, BLUE, 38, y - 8, sanitize(grp.name() + " (Top " + grp.advancingTop() + " advance):"));
                drawText(cs, regular, 8.2f, SLATE_DARK, 195, y - 8, truncate(sanitize(membersStr), 85));
                y -= 26;
            }
            y -= 8;
        }

        // Match Fixtures Table Header
        drawText(cs, bold, 10, NAVY, 32, y, "Match Fixtures & Results (" + matches.size() + " matches)");
        y -= 16;
        drawFixturesHeader(cs, bold, 32, y, w - 64);
        y -= 20;

        for (DrawService.DrawMatchDto m : matches) {
            if (y < 64) {
                cs.close();
                page = new PDPage(pageSize);
                doc.addPage(page);
                createdPages.add(page);
                pageSubtitles.add(sub);
                cs = new PDPageContentStream(doc, page);
                drawHeader(doc, cs, pageSize, bold, regular, spec, sec.categoryName() + " — Fixtures (Cont.)", "");
                y = h - 134;
                drawFixturesHeader(cs, bold, 32, y, w - 64);
                y -= 20;
            }

            List<DrawService.ParticipantSlotDto> ps = m.participants();
            String p1 = ps.size() >= 1 ? (ps.get(0).bye() ? "BYE" : ps.get(0).displayName()) : "TBD";
            String p2 = ps.size() >= 2 ? (ps.get(1).bye() ? "BYE" : ps.get(1).displayName()) : "TBD";
            ScheduleInfo sch = sec.scheduleByMatchId().get(m.id());
            String courtTime = sch != null
                    ? ((sch.courtName() != null ? sch.courtName() : "—") + (sch.scheduledWindow() != null ? " " + sch.scheduledWindow() : ""))
                    : "Unscheduled";
            String result = m.scoreSummary() != null ? m.scoreSummary() : m.status();

            cs.setStrokingColor(new Color(226, 232, 240));
            cs.setLineWidth(0.5f);
            cs.moveTo(32, y - 5);
            cs.lineTo(w - 32, y - 5);
            cs.stroke();

            drawText(cs, bold, 8, BLUE, 36, y, sanitize(m.matchCode()));
            drawText(cs, regular, 7.8f, SLATE_MUTED, 84, y, truncate(sanitize(m.roundName()), 16));
            drawText(cs, bold, 8, SLATE_DARK, 175, y, truncate(sanitize(p1), 28));
            drawText(cs, bold, 8, SLATE_DARK, 325, y, truncate(sanitize(p2), 28));
            drawText(cs, regular, 7.5f, SLATE_MUTED, 470, y, truncate(sanitize(courtTime), 22));
            drawRightText(cs, bold, 7.8f, NAVY, w - 36, y, truncate(sanitize(result), 18));
            y -= 17;
        }
        cs.close();
    }

    private static void drawFixturesHeader(PDPageContentStream cs, PDType1Font bold, float x, float y, float w) throws IOException {
        cs.setNonStrokingColor(NAVY);
        cs.addRect(x, y - 4, w, 18);
        cs.fill();
        drawText(cs, bold, 7.8f, Color.WHITE, x + 4, y + 2, "Match");
        drawText(cs, bold, 7.8f, Color.WHITE, x + 52, y + 2, "Round");
        drawText(cs, bold, 7.8f, Color.WHITE, x + 143, y + 2, "Player / Team A");
        drawText(cs, bold, 7.8f, Color.WHITE, x + 293, y + 2, "Player / Team B");
        drawText(cs, bold, 7.8f, Color.WHITE, x + 438, y + 2, "Court & Time");
        drawRightText(cs, bold, 7.8f, Color.WHITE, x + w - 4, y + 2, "Status / Score");
    }

    private static void drawHeader(
            PDDocument doc,
            PDPageContentStream cs,
            PDRectangle rect,
            PDType1Font bold,
            PDType1Font regular,
            TournamentDrawPdfSpec spec,
            String categoryHeader,
            String metaLine
    ) throws IOException {
        float w = rect.getWidth();
        float h = rect.getHeight();

        // Midnight navy banner header strip
        cs.setNonStrokingColor(NAVY);
        cs.addRect(0, h - 84, w, 84);
        cs.fill();
        cs.setNonStrokingColor(TEAL);
        cs.addRect(0, h - 87, w, 3);
        cs.fill();

        float textX = 32;
        if (spec.orgLogoBytes() != null) {
            if (drawImage(doc, cs, spec.orgLogoBytes(), 32, h - 68, 48, 48)) {
                textX = 90;
            }
        }
        if (spec.tournamentLogoBytes() != null) {
            drawImage(doc, cs, spec.tournamentLogoBytes(), w - 80, h - 68, 48, 48);
        }

        drawText(cs, bold, 9.5f, new Color(94, 234, 212), textX, h - 26, sanitize(spec.organizationName()));
        drawText(cs, bold, 16, Color.WHITE, textX, h - 46, sanitize(spec.tournamentName()));
        drawText(cs, regular, 8.8f, new Color(203, 213, 225), textX, h - 62,
                sanitize(spec.venueText()) + "   ·   " + sanitize(spec.dateRangeText()));

        // Category subheader bar
        cs.setNonStrokingColor(BG_SOFT);
        cs.addRect(0, h - 114, w, 27);
        cs.fill();
        drawText(cs, bold, 10.5f, SLATE_DARK, 32, h - 104, sanitize(categoryHeader));
        if (!metaLine.isBlank()) {
            drawRightText(cs, regular, 8.2f, SLATE_MUTED, w - 32, h - 104, sanitize(metaLine));
        }
    }

    private static boolean drawImage(PDDocument doc, PDPageContentStream cs, byte[] bytes, float x, float y, float w, float h) {
        if (bytes == null || bytes.length == 0) return false;
        try {
            BufferedImage img = ImageIO.read(new ByteArrayInputStream(bytes));
            if (img == null) return false;
            PDImageXObject pdImg = LosslessFactory.createFromImage(doc, img);
            cs.drawImage(pdImg, x, y, w, h);
            return true;
        } catch (Exception ex) {
            return false;
        }
    }

    private static void drawText(PDPageContentStream cs, PDType1Font font, float size, Color color, float x, float y, String text) throws IOException {
        cs.beginText();
        cs.setFont(font, size);
        cs.setNonStrokingColor(color);
        cs.newLineAtOffset(x, y);
        cs.showText(text);
        cs.endText();
    }

    private static void drawRightText(PDPageContentStream cs, PDType1Font font, float size, Color color, float rightX, float y, String text) throws IOException {
        float width = font.getStringWidth(text) / 1000f * size;
        drawText(cs, font, size, color, Math.max(32, rightX - width), y, text);
    }

    private static String sanitize(String raw) {
        if (raw == null) return "";
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            if (c >= 32 && c <= 126) sb.append(c);
            else if (c == '\u2013' || c == '\u2014') sb.append('-');
            else if (c == '\u00B7') sb.append('.');
            else sb.append(' ');
        }
        return sb.toString().replaceAll("\\s+", " ").trim();
    }

    private static String truncate(String s, int max) {
        if (s == null || s.length() <= max) return s == null ? "" : s;
        return s.substring(0, Math.max(0, max - 2)) + "..";
    }
}
