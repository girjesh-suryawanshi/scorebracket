package com.tournamentos.certificates;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;

/**
 * Generates printable landscape A4 PDF certificates via Apache PDFBox 3.x with embedded ZXing QR code.
 */
public final class CertificatePdfGenerator {

    private CertificatePdfGenerator() {}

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
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDRectangle pageRect = new PDRectangle(PDRectangle.A4.getHeight(), PDRectangle.A4.getWidth());
            PDPage page = new PDPage(pageRect);
            doc.addPage(page);

            Color primary = parseHex(primaryHex, new Color(7, 85, 255));
            Color accent = parseHex(accentHex, new Color(244, 180, 0));

            PDType1Font bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            PDType1Font regular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);

            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                float w = pageRect.getWidth();
                float h = pageRect.getHeight();

                // Outer border & accent trim
                cs.setStrokingColor(primary);
                cs.setLineWidth(6);
                cs.addRect(24, 24, w - 48, h - 48);
                cs.stroke();

                cs.setStrokingColor(accent);
                cs.setLineWidth(2);
                cs.addRect(34, 34, w - 68, h - 68);
                cs.stroke();

                drawCentered(cs, bold, 16, primary, w / 2, h - 80, sanitize(tournamentName));
                drawCentered(cs, bold, 32, new Color(15, 23, 42), w / 2, h - 140, sanitize(titleText));
                drawCentered(cs, regular, 13, new Color(100, 116, 139), w / 2, h - 170, sanitize(subtitleText));

                drawCentered(cs, bold, 34, primary, w / 2, h - 245, sanitize(recipientName));
                drawCentered(cs, bold, 20, accent.darker(), w / 2, h - 295, sanitize(awardTitle));
                if (categoryName != null && !categoryName.isBlank()) {
                    drawCentered(cs, regular, 15, new Color(51, 65, 85), w / 2, h - 325, "Event: " + sanitize(categoryName));
                }

                // Signature lines
                cs.setStrokingColor(new Color(148, 163, 184));
                cs.setLineWidth(1);
                cs.moveTo(110, 110);
                cs.lineTo(290, 110);
                cs.stroke();
                drawCentered(cs, regular, 11, new Color(71, 85, 105), 200, 92, sanitize(directorLabel));

                cs.moveTo(w - 290, 110);
                cs.lineTo(w - 110, 110);
                cs.stroke();
                drawCentered(cs, regular, 11, new Color(71, 85, 105), w - 200, 92, sanitize(refereeLabel));

                if (includeQr) {
                    byte[] qrPng = generateQrPng(verifyUrl, 160);
                    PDImageXObject qrImg = PDImageXObject.createFromByteArray(doc, qrPng, "qr");
                    cs.drawImage(qrImg, w / 2 - 42, 66, 84, 84);
                }
                drawCentered(cs, regular, 9, new Color(100, 116, 139), w / 2, 50, "Verify: " + sanitize(verificationCode));
            }

            doc.save(out);
            return out.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to render certificate PDF.", ex);
        }
    }

    public static byte[] generateQrPng(String content, int size) {
        try {
            BitMatrix matrix = new QRCodeWriter().encode(content, BarcodeFormat.QR_CODE, size, size);
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(matrix, "PNG", baos);
            return baos.toByteArray();
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to generate certificate QR image.", ex);
        }
    }

    private static void drawCentered(
            PDPageContentStream cs, PDType1Font font, float size, Color color, float centerX, float y, String text
    ) throws IOException {
        float width = font.getStringWidth(text) / 1000f * size;
        cs.beginText();
        cs.setFont(font, size);
        cs.setNonStrokingColor(color);
        cs.newLineAtOffset(centerX - width / 2f, y);
        cs.showText(text);
        cs.endText();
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

    private static String sanitize(String s) {
        if (s == null) return "";
        return s.replaceAll("[^\\x20-\\x7E]", " ").trim();
    }
}
