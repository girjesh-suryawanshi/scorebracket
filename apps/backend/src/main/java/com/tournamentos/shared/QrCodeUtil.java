package com.tournamentos.shared;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;

import java.io.ByteArrayOutputStream;

/**
 * Shared ZXing QR code PNG generator for certificates and public tournament/scoring links.
 */
public final class QrCodeUtil {

    private QrCodeUtil() {}

    public static byte[] generatePng(String content, int size) {
        try {
            int clamped = Math.max(120, Math.min(size, 1024));
            BitMatrix matrix = new QRCodeWriter().encode(content, BarcodeFormat.QR_CODE, clamped, clamped);
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(matrix, "PNG", baos);
            return baos.toByteArray();
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to generate QR image.", ex);
        }
    }
}
