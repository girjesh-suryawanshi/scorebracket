package com.tournamentos.scoring;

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
import java.util.List;

/**
 * Generates official printable A4 Landscape Badminton Score Sheet PDFs via Apache PDFBox 3.x.
 * Supports blank pre-match sheets as well as completed match score sheets from persisted state.
 */
public final class ScoreSheetPdfGenerator {

    private static final Color NAVY = new Color(20, 36, 58);
    private static final Color BLUE = new Color(37, 99, 235);
    private static final Color TEAL = new Color(20, 184, 166);
    private static final Color SLATE_DARK = new Color(23, 32, 51);
    private static final Color SLATE_MUTED = new Color(100, 116, 139);
    private static final Color BORDER = new Color(148, 163, 184);
    private static final Color BG_SOFT = new Color(245, 247, 250);
    private static final Color GREEN = new Color(22, 163, 74);

    private static final DateTimeFormatter TS_FMT = DateTimeFormatter.ofPattern("dd MMM yyyy, HH:mm")
            .withZone(ZoneId.systemDefault());

    private ScoreSheetPdfGenerator() {}

    public record GameLineSpec(int gameNumber, int side1Points, int side2Points, Integer winnerSlot) {}

    public record ScoreSheetSpec(
            boolean blankMode,
            String organizationName,
            byte[] orgLogoBytes,
            String tournamentName,
            String venueText,
            String tournamentDateText,
            String categoryName,
            String gameFormat,
            String matchCode,
            String roundName,
            String courtName,
            String scheduledTimeText,
            String matchStatus,
            String umpireName,
            String side1Name,
            Integer side1Seed,
            byte[] side1PhotoBytes,
            String side2Name,
            Integer side2Seed,
            byte[] side2PhotoBytes,
            int bestOfGames,
            int pointsToWin,
            int intervalAtPoints,
            int shuttlesUsed,
            String durationText,
            Integer winnerSlot,
            String winnerName,
            String scoreSummary,
            List<GameLineSpec> games
    ) {}

    public static byte[] generatePdf(ScoreSheetSpec spec) {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDRectangle rect = new PDRectangle(PDRectangle.A4.getHeight(), PDRectangle.A4.getWidth());
            PDPage page = new PDPage(rect);
            doc.addPage(page);

            PDType1Font bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            PDType1Font regular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);

            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                float w = rect.getWidth();
                float h = rect.getHeight();

                // Header Banner
                cs.setNonStrokingColor(NAVY);
                cs.addRect(0, h - 68, w, 68);
                cs.fill();
                cs.setNonStrokingColor(TEAL);
                cs.addRect(0, h - 71, w, 3);
                cs.fill();

                float leftTextX = 28;
                if (drawImage(doc, cs, spec.orgLogoBytes(), 28, h - 56, 42, 42)) {
                    leftTextX = 78;
                }
                drawText(cs, bold, 9, new Color(94, 234, 212), leftTextX, h - 22, sanitize(spec.organizationName()));
                drawText(cs, bold, 14.5f, Color.WHITE, leftTextX, h - 40, sanitize(spec.tournamentName()));
                drawText(cs, regular, 8.2f, new Color(203, 213, 225), leftTextX, h - 54,
                        sanitize(spec.venueText()) + "  ·  " + sanitize(spec.tournamentDateText()));

                drawRightText(cs, bold, 12, Color.WHITE, w - 28, h - 28, "OFFICIAL BADMINTON SCORE SHEET");
                drawRightText(cs, bold, 8.5f, new Color(94, 234, 212), w - 28, h - 45,
                        (spec.blankMode() ? "BLANK PRINTABLE SHEET" : "MATCH RECORD (" + sanitize(spec.matchStatus()) + ")")
                                + "  ·  " + sanitize(spec.gameFormat()));

                // Match Metadata Grid
                float metaY = h - 110;
                cs.setNonStrokingColor(BG_SOFT);
                cs.addRect(28, metaY, w - 56, 34);
                cs.fill();
                cs.setStrokingColor(BORDER);
                cs.setLineWidth(0.7f);
                cs.addRect(28, metaY, w - 56, 34);
                cs.stroke();

                drawMetaField(cs, bold, regular, 36, metaY, "Category", spec.categoryName());
                drawMetaField(cs, bold, regular, 185, metaY, "Match #", spec.matchCode());
                drawMetaField(cs, bold, regular, 275, metaY, "Round", spec.roundName());
                drawMetaField(cs, bold, regular, 385, metaY, "Court", spec.courtName() != null ? spec.courtName() : "______");
                drawMetaField(cs, bold, regular, 485, metaY, "Scheduled Time",
                        spec.scheduledTimeText() != null ? spec.scheduledTimeText() : "__________");
                drawMetaField(cs, bold, regular, 615, metaY, "Umpire / Official",
                        spec.umpireName() != null && !spec.umpireName().isBlank() ? spec.umpireName() : "_________________");
                drawMetaField(cs, bold, regular, 745, metaY, "Shuttles",
                        spec.blankMode() ? "_____" : String.valueOf(spec.shuttlesUsed()));

                // Side A & Side B Banner Strip
                float pY = metaY - 54;
                float halfW = (w - 68) / 2f;
                drawSideCard(doc, cs, bold, regular, 28, pY, halfW, 46,
                        "SIDE A (PLAYER / TEAM A)", spec.side1Name(), spec.side1Seed(), spec.side1PhotoBytes(),
                        !spec.blankMode() && Integer.valueOf(1).equals(spec.winnerSlot()));
                drawSideCard(doc, cs, bold, regular, 28 + halfW + 12, pY, halfW, 46,
                        "SIDE B (PLAYER / TEAM B)", spec.side2Name(), spec.side2Seed(), spec.side2PhotoBytes(),
                        !spec.blankMode() && Integer.valueOf(2).equals(spec.winnerSlot()));

                // Three Official Game Scoring Grids (Game 1, Game 2, Game 3)
                float gridTop = pY - 8;
                float gridH = 90;
                float gridGap = 6;

                for (int g = 1; g <= 3; g++) {
                    GameLineSpec gSpec = findGame(spec.games(), g);
                    float gy = gridTop - g * gridH - (g - 1) * gridGap;
                    drawGameScoringBlock(cs, bold, regular, 28, gy, w - 56, gridH, g, gSpec, spec);
                }

                // Bottom Outcome, Interval/Ends Notes & Signatures Block
                float botY = 38;
                float botH = 90;
                cs.setNonStrokingColor(Color.WHITE);
                cs.addRect(28, botY, w - 56, botH);
                cs.fill();
                cs.setStrokingColor(BORDER);
                cs.setLineWidth(0.8f);
                cs.addRect(28, botY, w - 56, botH);
                cs.stroke();

                // Left outcome box
                float box1W = 285;
                cs.moveTo(28 + box1W, botY);
                cs.lineTo(28 + box1W, botY + botH);
                cs.stroke();

                drawText(cs, bold, 8.5f, BLUE, 36, botY + botH - 15,
                        "OFFICIAL RESULT  (Best of " + spec.bestOfGames() + " to " + spec.pointsToWin() + " pts)");
                if (!spec.blankMode() && spec.winnerName() != null) {
                    drawText(cs, bold, 10, GREEN, 36, botY + botH - 34,
                            "Winner: " + truncate(sanitize(spec.winnerName()), 38));
                    drawText(cs, bold, 9.5f, SLATE_DARK, 36, botY + botH - 50,
                            "Final Score: " + sanitize(spec.scoreSummary()));
                } else {
                    drawText(cs, regular, 8.5f, SLATE_DARK, 36, botY + botH - 35,
                            "Match Winner: _______________________________");
                    drawText(cs, regular, 8.5f, SLATE_DARK, 36, botY + botH - 52,
                            "Final Score:   G1: ____-____   G2: ____-____   G3: ____-____");
                }
                drawText(cs, regular, 8, SLATE_MUTED, 36, botY + 12,
                        "Duration: " + (!spec.blankMode() && spec.durationText() != null ? sanitize(spec.durationText()) : "________ min")
                                + "   ·   Ends change after G1, G2 & at " + spec.intervalAtPoints() + " in G3");

                // Right signatures & remarks box
                float sigX = 28 + box1W + 12;
                drawText(cs, bold, 8.5f, NAVY, sigX, botY + botH - 15, "REMARKS & OFFICIAL SIGNATURES");
                drawText(cs, regular, 8, SLATE_MUTED, sigX, botY + botH - 31,
                        "Player / Referee Remarks: ____________________________________________________________________");
                drawText(cs, regular, 8, SLATE_DARK, sigX, botY + 14,
                        "Umpire Signature: _____________________     Referee / Desk: _____________________     Captains: _______________");

                // Footer
                drawText(cs, regular, 7.8f, SLATE_MUTED, 28, 20,
                        "Generated by ScoreBracket Badminton Operations  ·  " + TS_FMT.format(Instant.now()));
                drawRightText(cs, bold, 7.8f, NAVY, w - 28, 20, "Match " + sanitize(spec.matchCode()) + " · Page 1 of 1");
            }

            doc.save(out);
            return out.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Failed generating score sheet PDF: " + ex.getMessage(), ex);
        }
    }

    private static void drawMetaField(PDPageContentStream cs, PDType1Font bold, PDType1Font regular,
                                      float x, float y, String label, String value) throws IOException {
        drawText(cs, regular, 7f, SLATE_MUTED, x, y + 22, sanitize(label));
        drawText(cs, bold, 8.8f, SLATE_DARK, x, y + 8, truncate(sanitize(value), 24));
    }

    private static void drawSideCard(
            PDDocument doc, PDPageContentStream cs, PDType1Font bold, PDType1Font regular,
            float x, float y, float w, float h,
            String sideTitle, String playerName, Integer seed, byte[] photoBytes, boolean isWinner
    ) throws IOException {
        cs.setNonStrokingColor(isWinner ? new Color(240, 253, 244) : Color.WHITE);
        cs.addRect(x, y, w, h);
        cs.fill();
        cs.setStrokingColor(isWinner ? GREEN : BORDER);
        cs.setLineWidth(isWinner ? 1.4f : 0.8f);
        cs.addRect(x, y, w, h);
        cs.stroke();

        float textX = x + 10;
        if (drawImage(doc, cs, photoBytes, x + 8, y + 6, 36, 36)) {
            textX = x + 52;
        }
        drawText(cs, bold, 7.2f, BLUE, textX, y + h - 13, sideTitle + (seed != null ? "  [Seed #" + seed + "]" : ""));
        drawText(cs, bold, 11.5f, SLATE_DARK, textX, y + 12, truncate(sanitize(playerName), 44));
        if (isWinner) {
            drawRightText(cs, bold, 8.5f, GREEN, x + w - 10, y + h - 14, "WINNER");
        }
    }

    private static void drawGameScoringBlock(
            PDPageContentStream cs, PDType1Font bold, PDType1Font regular,
            float x, float y, float w, float h, int gameNum, GameLineSpec gSpec, ScoreSheetSpec spec
    ) throws IOException {
        cs.setNonStrokingColor(Color.WHITE);
        cs.addRect(x, y, w, h);
        cs.fill();
        cs.setStrokingColor(BORDER);
        cs.setLineWidth(0.8f);
        cs.addRect(x, y, w, h);
        cs.stroke();

        // Top mini bar for Game label, Interval/Ends note, Score summary
        float topH = 20;
        cs.setNonStrokingColor(BG_SOFT);
        cs.addRect(x, y + h - topH, w, topH);
        cs.fill();
        cs.moveTo(x, y + h - topH);
        cs.lineTo(x + w, y + h - topH);
        cs.stroke();

        String gameLabel = "GAME " + gameNum + (gameNum == 3 ? " (Decider / Change ends at " + spec.intervalAtPoints() + ")" : "");
        drawText(cs, bold, 8.5f, NAVY, x + 8, y + h - 14, gameLabel);
        drawText(cs, regular, 7.5f, SLATE_MUTED, x + 260, y + h - 14,
                "Interval at " + spec.intervalAtPoints() + " pts   |   S = Initial Server   R = Initial Receiver");

        if (!spec.blankMode() && gSpec != null) {
            String winTag = Integer.valueOf(1).equals(gSpec.winnerSlot()) ? "Winner: Side A"
                    : (Integer.valueOf(2).equals(gSpec.winnerSlot()) ? "Winner: Side B" : "In Progress");
            drawRightText(cs, bold, 8.8f, BLUE, x + w - 10, y + h - 14,
                    "Score: " + gSpec.side1Points() + " - " + gSpec.side2Points() + "  (" + winTag + ")");
        } else {
            drawRightText(cs, bold, 8.2f, SLATE_MUTED, x + w - 10, y + h - 14,
                    "Final Score:  [    ]  -  [    ]    Game Winner:  [  ] Side A   [  ] Side B");
        }

        // Two rows (Side A & Side B), 30 point rally boxes each + S/R + Score column
        float rowH = (h - topH) / 2f;
        float labelColW = 158;
        float scoreBoxW = 54;
        float rallyAreaW = w - labelColW - scoreBoxW - 10;
        float cellW = rallyAreaW / 31f; // 0..30 = 31 boxes

        // Divider between Side A & Side B
        cs.setStrokingColor(BORDER);
        cs.moveTo(x, y + rowH);
        cs.lineTo(x + w, y + rowH);
        cs.stroke();

        drawPointRow(cs, bold, regular, x, y + rowH, rowH, labelColW, cellW, scoreBoxW,
                "A: " + truncate(sanitize(spec.side1Name()), 23),
                !spec.blankMode() && gSpec != null ? gSpec.side1Points() : null,
                spec.intervalAtPoints(), !spec.blankMode() && gSpec != null && Integer.valueOf(1).equals(gSpec.winnerSlot()));

        drawPointRow(cs, bold, regular, x, y, rowH, labelColW, cellW, scoreBoxW,
                "B: " + truncate(sanitize(spec.side2Name()), 23),
                !spec.blankMode() && gSpec != null ? gSpec.side2Points() : null,
                spec.intervalAtPoints(), !spec.blankMode() && gSpec != null && Integer.valueOf(2).equals(gSpec.winnerSlot()));
    }

    private static void drawPointRow(
            PDPageContentStream cs, PDType1Font bold, PDType1Font regular,
            float x, float y, float rowH, float labelColW, float cellW, float scoreBoxW,
            String sideLabel, Integer finalPoints, int intervalPt, boolean rowWon
    ) throws IOException {
        drawText(cs, bold, 7.6f, SLATE_DARK, x + 6, y + rowH / 2f - 2.5f, sideLabel);
        drawText(cs, regular, 6.8f, SLATE_MUTED, x + labelColW - 26, y + rowH / 2f - 2.5f, "[S/R]");

        float rx = x + labelColW;
        for (int pt = 0; pt <= 30; pt++) {
            float cx = rx + pt * cellW;
            if (pt == intervalPt) {
                cs.setNonStrokingColor(new Color(224, 242, 254));
                cs.addRect(cx, y, cellW, rowH);
                cs.fill();
            }
            if (finalPoints != null && pt > 0 && pt <= finalPoints) {
                cs.setNonStrokingColor(new Color(219, 234, 254));
                cs.addRect(cx + 0.5f, y + 0.5f, cellW - 1f, rowH - 1f);
                cs.fill();
            }
            cs.setStrokingColor(new Color(203, 213, 225));
            cs.setLineWidth(pt == intervalPt ? 1.0f : 0.45f);
            cs.addRect(cx, y, cellW, rowH);
            cs.stroke();
            drawText(cs, regular, 6.2f, SLATE_MUTED, cx + 2.5f, y + rowH / 2f - 2f, String.valueOf(pt));
        }

        // Final score cell
        float sx = rx + 31 * cellW + 4;
        cs.setNonStrokingColor(rowWon ? new Color(220, 252, 231) : BG_SOFT);
        cs.addRect(sx, y + 4, scoreBoxW, rowH - 8);
        cs.fill();
        cs.setStrokingColor(rowWon ? GREEN : BORDER);
        cs.addRect(sx, y + 4, scoreBoxW, rowH - 8);
        cs.stroke();
        if (finalPoints != null) {
            drawText(cs, bold, 10, rowWon ? GREEN : NAVY, sx + 18, y + rowH / 2f - 3.5f, String.valueOf(finalPoints));
        }
    }

    private static GameLineSpec findGame(List<GameLineSpec> games, int gNum) {
        if (games == null) return null;
        return games.stream().filter(g -> g.gameNumber() == gNum).findFirst().orElse(null);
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
        drawText(cs, font, size, color, Math.max(28, rightX - width), y, text);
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
