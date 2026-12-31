package com.tournamentos.certificates;

import com.tournamentos.shared.QrCodeUtil;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.apache.pdfbox.pdmodel.graphics.state.PDExtendedGraphicsState;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Locale;

/**
 * Generates high-resolution A4 (Landscape or Portrait) PDF certificates via Apache PDFBox 3.x
 * with type-distinct layouts (WINNER / RUNNER_UP / PARTICIPATION), logos, player photos, placeholders, and ZXing QR verification.
 */
public final class CertificatePdfGenerator {

    private CertificatePdfGenerator() {}

    public record CertificateLayoutOptions(
            Float titleFontSize,
            Float subtitleFontSize,
            Float recipientFontSize,
            String fontWeight,
            String titleColor,
            String subtitleColor,
            String recipientColor,
            Float letterSpacing,
            Float lineHeight,
            String backgroundColor,
            String backgroundFit,
            Float borderThickness,
            String borderColor,
            Float headerYPct,
            Float titleYPct,
            Float subtitleYPct,
            Float recipientYPct,
            Float sig1XPct,
            Float sig1YPct,
            Float sig1Width,
            Float sig1Height,
            Float sig2XPct,
            Float sig2YPct,
            Float sig2Width,
            Float sig2Height,
            Float qrXPct,
            Float qrYPct,
            Float logoSize,
            Float photoWidth
    ) {
        public static CertificateLayoutOptions defaults() {
            return new CertificateLayoutOptions(
                    28f, 12f, 30f, "BOLD", "#172033", "#64748B", null, 0f, 1.35f,
                    "#FCFDFE", "COVER", 4f, null,
                    12f, 27f, 34f, 47f,
                    21f, 82f, 110f, 42f,
                    79f, 82f, 110f, 42f,
                    50f, 82f, 54f, 80f
            );
        }
    }

    public record CertificatePdfSpec(
            String templateType,
            String presetKey,
            String orientation,
            String backgroundStyle,
            String fontFamily,
            String fontSizeScale,
            String textAlignment,
            String titleText,
            String subtitleText,
            String tournamentName,
            String organizationName,
            String recipientName,
            String awardTitle,
            String categoryName,
            String tournamentDateText,
            String venueText,
            String issueDateText,
            String verificationCode,
            String verifyUrl,
            String primaryHex,
            String accentHex,
            String directorLabel,
            String directorDesignation,
            String refereeLabel,
            String refereeDesignation,
            boolean includeQr,
            boolean includePlayerPhoto,
            byte[] orgLogoBytes,
            byte[] tournamentLogoBytes,
            byte[] playerPhotoBytes,
            byte[] signature1Bytes,
            byte[] signature2Bytes,
            byte[] backgroundImageBytes,
            double backgroundOpacity,
            CertificateLayoutOptions layout
    ) {
        public CertificatePdfSpec(
                String templateType, String presetKey, String orientation, String backgroundStyle,
                String fontFamily, String fontSizeScale, String textAlignment,
                String titleText, String subtitleText, String tournamentName, String organizationName,
                String recipientName, String awardTitle, String categoryName,
                String tournamentDateText, String venueText, String issueDateText,
                String verificationCode, String verifyUrl, String primaryHex, String accentHex,
                String directorLabel, String directorDesignation, String refereeLabel, String refereeDesignation,
                boolean includeQr, boolean includePlayerPhoto,
                byte[] orgLogoBytes, byte[] tournamentLogoBytes, byte[] playerPhotoBytes
        ) {
            this(templateType, presetKey, orientation, backgroundStyle, fontFamily, fontSizeScale, textAlignment,
                    titleText, subtitleText, tournamentName, organizationName, recipientName, awardTitle, categoryName,
                    tournamentDateText, venueText, issueDateText, verificationCode, verifyUrl, primaryHex, accentHex,
                    directorLabel, directorDesignation, refereeLabel, refereeDesignation, includeQr, includePlayerPhoto,
                    orgLogoBytes, tournamentLogoBytes, playerPhotoBytes, null, null, null, 0.18, CertificateLayoutOptions.defaults());
        }
    }

    public static byte[] generatePdf(
            String titleText,
            String subtitleText,
            String tournamentName,
            String recipientName,
            String awardTitle,
            String categoryName,
            String verificationCode,
            String verifyUrl,
            String primaryHex,
            String accentHex,
            String directorLabel,
            String refereeLabel,
            boolean includeQr
    ) {
        return generatePdf(new CertificatePdfSpec(
                "WINNER", "PREMIUM_GOLD", "LANDSCAPE", "ROYAL_BORDER", "HELVETICA", "MEDIUM", "CENTER",
                titleText, subtitleText, tournamentName, "ScoreBracket Organizer",
                recipientName, awardTitle, categoryName, "", "", "",
                verificationCode, verifyUrl, primaryHex, accentHex,
                directorLabel, "Organizer", refereeLabel, "Technical Official",
                includeQr, false, null, null, null
        ));
    }

    public static byte[] generatePdf(CertificatePdfSpec spec) {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            boolean portrait = "PORTRAIT".equalsIgnoreCase(spec.orientation());
            PDRectangle pageRect = portrait
                    ? PDRectangle.A4
                    : new PDRectangle(PDRectangle.A4.getHeight(), PDRectangle.A4.getWidth());
            PDPage page = new PDPage(pageRect);
            doc.addPage(page);

            Color primary = parseHex(spec.primaryHex(), new Color(20, 36, 58));
            Color accent = parseHex(spec.accentHex(), new Color(217, 119, 6));
            CertificateLayoutOptions lo = spec.layout() != null ? spec.layout() : CertificateLayoutOptions.defaults();
            String cType = spec.templateType() != null ? spec.templateType().toUpperCase(Locale.ROOT) : "WINNER";
            String align = spec.textAlignment() != null ? spec.textAlignment().toUpperCase(Locale.ROOT) : "CENTER";
            float scale = "LARGE".equalsIgnoreCase(spec.fontSizeScale()) ? 1.12f
                    : "SMALL".equalsIgnoreCase(spec.fontSizeScale()) ? 0.90f : 1.0f;

            boolean useNormalWeight = "NORMAL".equalsIgnoreCase(lo.fontWeight());
            PDType1Font bold = selectFont(spec.fontFamily(), !useNormalWeight);
            PDType1Font regular = selectFont(spec.fontFamily(), false);

            String resolvedTitle = resolvePlaceholders(spec.titleText(), spec);
            String resolvedSub = resolvePlaceholders(spec.subtitleText(), spec);

            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                float w = pageRect.getWidth();
                float h = pageRect.getHeight();

                // Background base color
                Color bgColor = parseHex(lo.backgroundColor(), new Color(252, 253, 255));
                cs.setNonStrokingColor(bgColor);
                cs.addRect(0, 0, w, h);
                cs.fill();

                // Optional background image with alpha opacity & fit mode
                if (spec.backgroundImageBytes() != null && spec.backgroundImageBytes().length > 0) {
                    float opacity = (float) Math.max(0.04, Math.min(1.0, spec.backgroundOpacity() > 0 ? spec.backgroundOpacity() : 0.18));
                    String fit = lo.backgroundFit() != null ? lo.backgroundFit().toUpperCase(Locale.ROOT) : "COVER";
                    drawBackgroundImage(doc, cs, spec.backgroundImageBytes(), w, h, opacity, fit);
                }

                // Type-distinct layout motifs with customizable border thickness/color
                Color borderColor = parseHex(lo.borderColor(), accent);
                float borderThick = lo.borderThickness() != null ? Math.max(0f, Math.min(12f, lo.borderThickness())) : 4f;
                if ("RUNNER_UP".equals(cType)) {
                    drawRunnerUpMotif(cs, w, h, primary, borderColor, borderThick);
                } else if ("PARTICIPATION".equals(cType)) {
                    drawParticipationMotif(cs, w, h, primary, borderColor, borderThick);
                } else {
                    drawWinnerMotif(cs, w, h, primary, borderColor, borderThick);
                }

                // Header logos (Org logo top-left, Tournament logo top-right)
                float logoSize = lo.logoSize() != null ? clamp(lo.logoSize(), 28f, 96f) : 54f;
                float headerYPct = lo.headerYPct() != null ? clamp(lo.headerYPct(), 6f, 28f) : 12f;
                float headerTopY = h * (1f - headerYPct / 100f);
                drawOptionalImageFit(doc, cs, spec.orgLogoBytes(), 50, headerTopY - logoSize + 14, logoSize, logoSize);
                drawOptionalImageFit(doc, cs, spec.tournamentLogoBytes(), w - 50 - logoSize, headerTopY - logoSize + 14, logoSize, logoSize);

                float contentLeft = "LEFT".equals(align) ? 62f : w / 2f;
                float contentRight = w - 62f;
                float letterSpace = lo.letterSpacing() != null ? clamp(lo.letterSpacing(), 0f, 5f) : 0f;
                float lineHeight = lo.lineHeight() != null ? clamp(lo.lineHeight(), 1.05f, 2.0f) : 1.35f;

                // Organization & Tournament header
                drawAligned(cs, bold, 11 * scale, primary, align, contentLeft, contentRight, headerTopY,
                        sanitize(spec.organizationName()), letterSpace);
                drawAligned(cs, bold, 15 * scale, new Color(37, 99, 235), align, contentLeft, contentRight, headerTopY - 20,
                        sanitize(spec.tournamentName()), 0f);

                float titleY = h * (1f - (lo.titleYPct() != null ? clamp(lo.titleYPct(), 16f, 52f) : 27f) / 100f);
                float subY = h * (1f - (lo.subtitleYPct() != null ? clamp(lo.subtitleYPct(), 22f, 65f) : 34f) / 100f);
                float recipientY = h * (1f - (lo.recipientYPct() != null ? clamp(lo.recipientYPct(), 34f, 75f) : 47f) / 100f);

                // Award Ribbon Pill
                String typeBadge = "RUNNER_UP".equals(cType) ? "DISTINGUISHED RUNNER-UP"
                        : "PARTICIPATION".equals(cType) ? "OFFICIAL PARTICIPATION" : "CHAMPIONSHIP AWARD";
                drawAligned(cs, bold, 10 * scale, accent.darker(), align, contentLeft, contentRight, titleY + 30, typeBadge, letterSpace);

                // Title
                float titleSize = (lo.titleFontSize() != null ? clamp(lo.titleFontSize(), 16f, 44f) : 28f) * scale;
                Color titleColor = parseHex(lo.titleColor(), new Color(23, 32, 51));
                drawAligned(cs, bold, titleSize, titleColor, align, contentLeft, contentRight, titleY,
                        sanitize(resolvedTitle), letterSpace);

                // Subtitle (wrapped cleanly with configurable lineHeight)
                float subSize = (lo.subtitleFontSize() != null ? clamp(lo.subtitleFontSize(), 9f, 20f) : 12f) * scale;
                Color subColor = parseHex(lo.subtitleColor(), new Color(100, 116, 139));
                float maxTextW = portrait ? (w - 130f) : (w - 220f);
                drawWrappedAligned(cs, regular, subSize, subColor, align, contentLeft, contentRight, maxTextW, subY,
                        sanitize(resolvedSub), subSize * lineHeight, letterSpace);

                // Player Photo (placed gracefully on right/portrait without colliding with text)
                boolean hasPhoto = spec.includePlayerPhoto() && spec.playerPhotoBytes() != null && spec.playerPhotoBytes().length > 0;
                float photoW = lo.photoWidth() != null ? clamp(lo.photoWidth(), 48f, 120f) : 80f;
                if (hasPhoto) {
                    float px = portrait ? (w / 2f - photoW / 2f) : (w - photoW - 64f);
                    float py = portrait ? Math.max(150f, recipientY - photoW - 44f) : (recipientY - photoW / 2f + 10f);
                    cs.setStrokingColor(accent);
                    cs.setLineWidth(2.2f);
                    cs.addRect(px - 3, py - 3, photoW + 6, photoW + 6);
                    cs.stroke();
                    drawOptionalImageFit(doc, cs, spec.playerPhotoBytes(), px, py, photoW, photoW);
                }

                float recipientSize = (lo.recipientFontSize() != null ? clamp(lo.recipientFontSize(), 18f, 44f) : 30f) * scale;
                Color recipientColor = parseHex(lo.recipientColor(), primary);
                drawAligned(cs, bold, recipientSize, recipientColor, align, contentLeft, contentRight, recipientY,
                        sanitize(spec.recipientName()), letterSpace);

                drawAligned(cs, bold, 16 * scale, accent.darker(), align, contentLeft, contentRight, recipientY - 30,
                        sanitize(spec.awardTitle()), 0f);

                if (spec.categoryName() != null && !spec.categoryName().isBlank()) {
                    drawAligned(cs, regular, 12.5f * scale, new Color(51, 65, 85), align, contentLeft, contentRight, recipientY - 52,
                            "Category: " + sanitize(spec.categoryName()), 0f);
                }

                String metaLine = buildMetaLine(spec.venueText(), spec.tournamentDateText(), spec.issueDateText());
                if (!metaLine.isBlank()) {
                    drawAligned(cs, regular, 10 * scale, new Color(100, 116, 139), align, contentLeft, contentRight, recipientY - 72,
                            sanitize(metaLine), 0f);
                }

                // Signatory 1 (position & signature image sizing from layout)
                float sig1X = w * ((lo.sig1XPct() != null ? clamp(lo.sig1XPct(), 10f, 45f) : 21f) / 100f);
                float sig1Y = h * (1f - (lo.sig1YPct() != null ? clamp(lo.sig1YPct(), 62f, 92f) : 82f) / 100f);
                float sig1W = lo.sig1Width() != null ? clamp(lo.sig1Width(), 56f, 190f) : 110f;
                float sig1H = lo.sig1Height() != null ? clamp(lo.sig1Height(), 22f, 84f) : 42f;
                if (spec.signature1Bytes() != null && spec.signature1Bytes().length > 0) {
                    drawOptionalImageFit(doc, cs, spec.signature1Bytes(), sig1X - sig1W / 2f, sig1Y + 4f, sig1W, sig1H);
                }
                cs.setStrokingColor(new Color(148, 163, 184));
                cs.setLineWidth(1);
                cs.moveTo(sig1X - 78, sig1Y);
                cs.lineTo(sig1X + 78, sig1Y);
                cs.stroke();
                drawCentered(cs, bold, 10.5f, new Color(23, 32, 51), sig1X, sig1Y - 15, sanitize(spec.directorLabel()));
                drawCentered(cs, regular, 9f, new Color(100, 116, 139), sig1X, sig1Y - 28, sanitize(spec.directorDesignation()));

                // Signatory 2
                float sig2X = w * ((lo.sig2XPct() != null ? clamp(lo.sig2XPct(), 55f, 90f) : 79f) / 100f);
                float sig2Y = h * (1f - (lo.sig2YPct() != null ? clamp(lo.sig2YPct(), 62f, 92f) : 82f) / 100f);
                float sig2W = lo.sig2Width() != null ? clamp(lo.sig2Width(), 56f, 190f) : 110f;
                float sig2H = lo.sig2Height() != null ? clamp(lo.sig2Height(), 22f, 84f) : 42f;
                if (spec.signature2Bytes() != null && spec.signature2Bytes().length > 0) {
                    drawOptionalImageFit(doc, cs, spec.signature2Bytes(), sig2X - sig2W / 2f, sig2Y + 4f, sig2W, sig2H);
                }
                cs.setStrokingColor(new Color(148, 163, 184));
                cs.moveTo(sig2X - 78, sig2Y);
                cs.lineTo(sig2X + 78, sig2Y);
                cs.stroke();
                drawCentered(cs, bold, 10.5f, new Color(23, 32, 51), sig2X, sig2Y - 15, sanitize(spec.refereeLabel()));
                drawCentered(cs, regular, 9f, new Color(100, 116, 139), sig2X, sig2Y - 28, sanitize(spec.refereeDesignation()));

                float qrX = w * ((lo.qrXPct() != null ? clamp(lo.qrXPct(), 12f, 88f) : 50f) / 100f);
                float qrY = h * (1f - (lo.qrYPct() != null ? clamp(lo.qrYPct(), 62f, 92f) : 82f) / 100f);
                if (spec.includeQr()) {
                    byte[] qrPng = generateQrPng(spec.verifyUrl(), 160);
                    PDImageXObject qrImg = PDImageXObject.createFromByteArray(doc, qrPng, "qr");
                    cs.drawImage(qrImg, qrX - 34, qrY - 18, 68, 68);
                }
                drawCentered(cs, regular, 8.5f, new Color(100, 116, 139), qrX, Math.max(36f, qrY - 32f),
                        "Certificate ID: " + sanitize(spec.verificationCode()) + " · Verify Online");
            }

            doc.save(out);
            return out.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to render certificate PDF.", ex);
        }
    }

    private static void drawWinnerMotif(PDPageContentStream cs, float w, float h, Color primary, Color accent, float thick) throws IOException {
        cs.setNonStrokingColor(primary);
        cs.addRect(20, h - 42, w - 40, 22);
        cs.fill();

        if (thick > 0f) {
            cs.setStrokingColor(accent);
            cs.setLineWidth(thick);
            cs.addRect(20, 20, w - 40, h - 40);
            cs.stroke();
        }

        cs.setStrokingColor(primary);
        cs.setLineWidth(1.6f);
        cs.addRect(30, 30, w - 60, h - 60);
        cs.stroke();
    }

    private static void drawRunnerUpMotif(PDPageContentStream cs, float w, float h, Color primary, Color accent, float thick) throws IOException {
        cs.setNonStrokingColor(new Color(226, 232, 240));
        cs.addRect(22, h - 36, w - 44, 14);
        cs.fill();

        if (thick > 0f) {
            cs.setStrokingColor(primary);
            cs.setLineWidth(thick);
            cs.addRect(22, 22, w - 44, h - 44);
            cs.stroke();
        }

        cs.setStrokingColor(accent);
        cs.setLineWidth(1.8f);
        cs.addRect(32, 32, w - 64, h - 64);
        cs.stroke();
    }

    private static void drawParticipationMotif(PDPageContentStream cs, float w, float h, Color primary, Color accent, float thick) throws IOException {
        cs.setNonStrokingColor(primary);
        cs.addRect(20, 20, 14, h - 40);
        cs.fill();
        cs.setNonStrokingColor(accent);
        cs.addRect(34, 20, 5, h - 40);
        cs.fill();

        if (thick > 0f) {
            cs.setStrokingColor(new Color(203, 213, 225));
            cs.setLineWidth(Math.min(thick, 3f));
            cs.addRect(20, 20, w - 40, h - 40);
            cs.stroke();
        }
    }

    private static void drawBackgroundImage(
            PDDocument doc, PDPageContentStream cs, byte[] rawBytes, float pageW, float pageH, float opacity, String fit
    ) {
        try {
            BufferedImage img = ImageIO.read(new ByteArrayInputStream(rawBytes));
            if (img == null) return;
            PDImageXObject pdImg = LosslessFactory.createFromImage(doc, img);
            PDExtendedGraphicsState gs = new PDExtendedGraphicsState();
            gs.setNonStrokingAlphaConstant(opacity);
            cs.saveGraphicsState();
            cs.setGraphicsStateParameters(gs);
            float iw = img.getWidth();
            float ih = img.getHeight();
            if ("CONTAIN".equals(fit)) {
                float ratio = Math.min(pageW / iw, pageH / ih);
                float dw = iw * ratio;
                float dh = ih * ratio;
                cs.drawImage(pdImg, (pageW - dw) / 2f, (pageH - dh) / 2f, dw, dh);
            } else if ("CENTER".equals(fit)) {
                float maxW = pageW * 0.65f;
                float maxH = pageH * 0.65f;
                float ratio = Math.min(maxW / iw, maxH / ih);
                float dw = iw * ratio;
                float dh = ih * ratio;
                cs.drawImage(pdImg, (pageW - dw) / 2f, (pageH - dh) / 2f, dw, dh);
            } else {
                float ratio = Math.max(pageW / iw, pageH / ih);
                float dw = iw * ratio;
                float dh = ih * ratio;
                cs.drawImage(pdImg, (pageW - dw) / 2f, (pageH - dh) / 2f, dw, dh);
            }
            cs.restoreGraphicsState();
        } catch (Exception ignored) {
            // Skip undecodable background image safely
        }
    }

    private static void drawOptionalImageFit(
            PDDocument doc, PDPageContentStream cs, byte[] rawBytes, float x, float y, float maxW, float maxH
    ) {
        if (rawBytes == null || rawBytes.length == 0) return;
        try {
            BufferedImage img = ImageIO.read(new ByteArrayInputStream(rawBytes));
            if (img != null) {
                PDImageXObject pdImg = LosslessFactory.createFromImage(doc, img);
                float ratio = Math.min(maxW / Math.max(1f, img.getWidth()), maxH / Math.max(1f, img.getHeight()));
                float dw = img.getWidth() * ratio;
                float dh = img.getHeight() * ratio;
                float dx = x + (maxW - dw) / 2f;
                float dy = y + (maxH - dh) / 2f;
                cs.drawImage(pdImg, dx, dy, dw, dh);
            } else {
                PDImageXObject pdImg = PDImageXObject.createFromByteArray(doc, rawBytes, "img");
                cs.drawImage(pdImg, x, y, maxW, maxH);
            }
        } catch (Exception ignored) {
            // Skip undecodable optional image rather than failing PDF export
        }
    }

    public static String resolvePlaceholders(String template, CertificatePdfSpec s) {
        if (template == null) return "";
        return template
                .replace("{{PLAYER_NAME}}", nonNull(s.recipientName()))
                .replace("{{TOURNAMENT_NAME}}", nonNull(s.tournamentName()))
                .replace("{{CATEGORY_NAME}}", nonNull(s.categoryName()))
                .replace("{{ACHIEVEMENT}}", nonNull(s.awardTitle()))
                .replace("{{ORGANIZATION_NAME}}", nonNull(s.organizationName()))
                .replace("{{TOURNAMENT_DATE}}", nonNull(s.tournamentDateText()))
                .replace("{{VENUE}}", nonNull(s.venueText()))
                .replace("{{CERTIFICATE_ID}}", nonNull(s.verificationCode()))
                .replace("{{ISSUE_DATE}}", nonNull(s.issueDateText()));
    }

    private static String buildMetaLine(String venue, String tDates, String issueDate) {
        StringBuilder sb = new StringBuilder();
        if (venue != null && !venue.isBlank()) sb.append(venue.trim());
        if (tDates != null && !tDates.isBlank()) {
            if (!sb.isEmpty()) sb.append(" · ");
            sb.append(tDates.trim());
        }
        if (issueDate != null && !issueDate.isBlank()) {
            if (!sb.isEmpty()) sb.append(" · ");
            sb.append("Issued ").append(issueDate.trim());
        }
        return sb.toString();
    }

    private static PDType1Font selectFont(String family, boolean isBold) {
        String f = family == null ? "HELVETICA" : family.toUpperCase(Locale.ROOT);
        return switch (f) {
            case "TIMES" -> new PDType1Font(isBold ? Standard14Fonts.FontName.TIMES_BOLD : Standard14Fonts.FontName.TIMES_ROMAN);
            case "COURIER" -> new PDType1Font(isBold ? Standard14Fonts.FontName.COURIER_BOLD : Standard14Fonts.FontName.COURIER);
            default -> new PDType1Font(isBold ? Standard14Fonts.FontName.HELVETICA_BOLD : Standard14Fonts.FontName.HELVETICA);
        };
    }

    public static byte[] generateQrPng(String content, int size) {
        return QrCodeUtil.generatePng(content, size);
    }

    private static void drawAligned(
            PDPageContentStream cs, PDType1Font font, float size, Color color,
            String alignment, float leftOrCenterX, float rightX, float y, String text, float characterSpacing
    ) throws IOException {
        String safe = text == null ? "" : text;
        if (safe.length() > 110) safe = safe.substring(0, 107) + "...";
        float width = font.getStringWidth(safe) / 1000f * size + Math.max(0, safe.length() - 1) * characterSpacing;
        float x = switch (alignment) {
            case "LEFT" -> leftOrCenterX;
            case "RIGHT" -> Math.max(48f, rightX - width);
            default -> leftOrCenterX - width / 2f;
        };
        cs.beginText();
        cs.setFont(font, size);
        cs.setNonStrokingColor(color);
        if (characterSpacing > 0f) {
            cs.setCharacterSpacing(characterSpacing);
        }
        cs.newLineAtOffset(x, y);
        cs.showText(safe);
        if (characterSpacing > 0f) {
            cs.setCharacterSpacing(0f);
        }
        cs.endText();
    }

    private static void drawWrappedAligned(
            PDPageContentStream cs, PDType1Font font, float size, Color color,
            String alignment, float leftOrCenterX, float rightX, float maxWidth, float startY,
            String text, float lineAdvance, float characterSpacing
    ) throws IOException {
        String safe = text == null ? "" : text;
        String[] words = safe.split("\\s+");
        java.util.List<String> lines = new java.util.ArrayList<>();
        StringBuilder cur = new StringBuilder();
        for (String w : words) {
            String candidate = cur.isEmpty() ? w : cur + " " + w;
            float cw = font.getStringWidth(candidate) / 1000f * size;
            if (cw > maxWidth && !cur.isEmpty() && lines.size() < 3) {
                lines.add(cur.toString());
                cur = new StringBuilder(w);
            } else {
                if (!cur.isEmpty()) cur.append(' ');
                cur.append(w);
            }
        }
        if (!cur.isEmpty()) lines.add(cur.toString());
        for (int i = 0; i < lines.size(); i++) {
            drawAligned(cs, font, size, color, alignment, leftOrCenterX, rightX, startY - i * lineAdvance, lines.get(i), characterSpacing);
        }
    }

    private static void drawCentered(
            PDPageContentStream cs, PDType1Font font, float size, Color color, float centerX, float y, String text
    ) throws IOException {
        drawAligned(cs, font, size, color, "CENTER", centerX, centerX, y, text, 0f);
    }

    private static float clamp(float val, float min, float max) {
        return Math.max(min, Math.min(max, val));
    }

    private static Color parseHex(String hex, Color fallback) {
        try {
            if (hex != null && hex.matches("^#[0-9A-Fa-f]{6}$")) {
                return Color.decode(hex);
            }
        } catch (Exception ignored) {
        }
        return fallback;
    }

    private static String nonNull(String s) {
        return s == null ? "" : s;
    }

    private static String sanitize(String s) {
        if (s == null) return "";
        return s.replaceAll("[^\\x20-\\x7E]", " ").trim();
    }
}
