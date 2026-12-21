package com.tournamentos.payments;

public interface PaymentGatewayProvider {

    String providerCode();

    String createGatewayOrder(long amountMinor, String currency, String receiptRef);

    boolean verifyCheckoutSignature(String gatewayOrderId, String gatewayPaymentId, String signature);

    boolean verifyWebhookSignature(String rawBody, String signatureHeader);

    String issueRefund(String gatewayPaymentId, long amountMinor, String reason);
}
