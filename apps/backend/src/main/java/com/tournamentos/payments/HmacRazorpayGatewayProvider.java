package com.tournamentos.payments;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.UUID;

@Component
public class HmacRazorpayGatewayProvider implements PaymentGatewayProvider {

    private final String keySecret;
    private final String webhookSecret;

    public HmacRazorpayGatewayProvider(
            @Value("${tournamentos.payments.razorpay-key-secret:rzp_test_dev_key_secret}") String keySecret,
            @Value("${tournamentos.payments.razorpay-webhook-secret:rzp_test_dev_webhook_secret}") String webhookSecret
    ) {
        this.keySecret = keySecret;
        this.webhookSecret = webhookSecret;
    }

    @Override
    public String providerCode() {
        return "RAZORPAY";
    }

    @Override
    public String createGatewayOrder(long amountMinor, String currency, String receiptRef) {
        return "order_" + UUID.randomUUID().toString().replace("-", "").substring(0, 14);
    }

    @Override
    public boolean verifyCheckoutSignature(String gatewayOrderId, String gatewayPaymentId, String signature) {
        if (gatewayOrderId == null || gatewayPaymentId == null || signature == null) {
            return false;
        }
        String expected = hmacSha256Hex(gatewayOrderId + "|" + gatewayPaymentId, keySecret);
        return MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8),
                signature.trim().getBytes(StandardCharsets.UTF_8)
        );
    }

    @Override
    public boolean verifyWebhookSignature(String rawBody, String signatureHeader) {
        if (rawBody == null || signatureHeader == null) {
            return false;
        }
        String expected = hmacSha256Hex(rawBody, webhookSecret);
        return MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8),
                signatureHeader.trim().getBytes(StandardCharsets.UTF_8)
        );
    }

    @Override
    public String issueRefund(String gatewayPaymentId, long amountMinor, String reason) {
        return "rfnd_" + UUID.randomUUID().toString().replace("-", "").substring(0, 14);
    }

    public String signCheckoutForDevTest(String gatewayOrderId, String gatewayPaymentId) {
        return hmacSha256Hex(gatewayOrderId + "|" + gatewayPaymentId, keySecret);
    }

    public String signWebhookForDevTest(String rawBody) {
        return hmacSha256Hex(rawBody, webhookSecret);
    }

    private String hmacSha256Hex(String payload, String secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to compute HMAC-SHA256", ex);
        }
    }
}
