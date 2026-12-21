package com.tournamentos.payments;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tournamentos.audit.AuditService;
import com.tournamentos.registrations.RegistrationService;
import com.tournamentos.shared.TokenHashUtil;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class PaymentService {

    private final PaymentOrderRepository orderRepo;
    private final PaymentTransactionRepository txRepo;
    private final PaymentWebhookEventRepository webhookRepo;
    private final RefundRepository refundRepo;
    private final FinancialLedgerRepository ledgerRepo;
    private final PaymentGatewayProvider gateway;
    private final HmacRazorpayGatewayProvider hmacProvider;
    private final RegistrationService registrationService;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;
    private final Environment environment;

    PaymentService(
            PaymentOrderRepository orderRepo,
            PaymentTransactionRepository txRepo,
            PaymentWebhookEventRepository webhookRepo,
            RefundRepository refundRepo,
            FinancialLedgerRepository ledgerRepo,
            PaymentGatewayProvider gateway,
            HmacRazorpayGatewayProvider hmacProvider,
            RegistrationService registrationService,
            AuditService auditService,
            JdbcTemplate jdbcTemplate,
            ObjectMapper objectMapper,
            Environment environment
    ) {
        this.orderRepo = orderRepo;
        this.txRepo = txRepo;
        this.webhookRepo = webhookRepo;
        this.refundRepo = refundRepo;
        this.ledgerRepo = ledgerRepo;
        this.gateway = gateway;
        this.hmacProvider = hmacProvider;
        this.registrationService = registrationService;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
        this.environment = environment;
    }

    public record PaymentOrderDto(
            UUID id,
            UUID organizationId,
            String domain,
            String referenceType,
            UUID referenceId,
            UUID tournamentId,
            String payerName,
            String payerEmail,
            long amountMinor,
            String currency,
            String gatewayProvider,
            String gatewayOrderId,
            String status,
            Instant paidAt,
            Instant createdAt
    ) {}

    public record RefundDto(
            UUID id,
            UUID paymentOrderId,
            String gatewayRefundId,
            long amountMinor,
            String reason,
            String status,
            Instant createdAt
    ) {}

    public record LedgerEntryDto(
            UUID id,
            String ledgerDomain,
            String entryType,
            UUID paymentOrderId,
            long amountMinor,
            String currency,
            String description,
            Instant createdAt
    ) {}

    public record PaymentsDashboardDto(
            long totalCollectionMinor,
            long successfulMinor,
            long pendingMinor,
            long failedMinor,
            long totalRefundedMinor,
            long paidOrdersCount,
            double successRatePercent,
            long entryFeeNetMinor,
            long subscriptionNetMinor,
            List<PaymentOrderDto> orders,
            List<RefundDto> refunds,
            List<LedgerEntryDto> ledgerEntries
    ) {}

    public record CreateEntryFeeOrderRequest(@NotNull UUID registrationId, String payerName, String payerEmail) {}

    public record CreateSubscriptionOrderRequest(@NotNull UUID invoiceId, String payerName, String payerEmail) {}

    public record VerifyPaymentRequest(
            @NotBlank String gatewayPaymentId,
            @NotBlank String signature,
            String paymentMethod
    ) {}

    public record IssueRefundRequest(@Min(1) long amountMinor, @NotBlank String reason) {}

    @Transactional
    public PaymentOrderDto createEntryFeeOrder(UUID orgId, UUID actorUserId, CreateEntryFeeOrderRequest req) {
        Map<String, Object> row;
        try {
            row = jdbcTemplate.queryForMap(
                    """
                    SELECT r.id, r.tournament_id, r.payment_status, r.status, c.entry_fee_minor, c.currency, c.name AS category_name
                    FROM registrations r
                    JOIN tournament_categories c ON c.id = r.category_id
                    WHERE r.id = ? AND r.organization_id = ?
                    """,
                    req.registrationId(),
                    orgId
            );
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Registration not found.");
        }

        if ("PAID".equals(String.valueOf(row.get("payment_status")))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Registration entry fee is already paid.");
        }
        long feeMinor = ((Number) row.get("entry_fee_minor")).longValue();
        if (feeMinor <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Registration category has zero entry fee.");
        }

        String currency = String.valueOf(row.get("currency"));
        UUID tournamentId = (UUID) row.get("tournament_id");
        String gwOrderId = gateway.createGatewayOrder(feeMinor, currency, req.registrationId().toString());
        Instant now = Instant.now();

        PaymentOrderEntity order = orderRepo.save(new PaymentOrderEntity(
                UUID.randomUUID(),
                orgId,
                "ENTRY_FEE",
                "REGISTRATION",
                req.registrationId(),
                tournamentId,
                req.payerName(),
                req.payerEmail(),
                feeMinor,
                currency,
                gateway.providerCode(),
                gwOrderId,
                now.plus(30, ChronoUnit.MINUTES),
                now
        ));
        auditService.record(orgId, actorUserId, "PAYMENT_ORDER_CREATED", "PAYMENT_ORDER", order.getId().toString(), null);
        return toDto(order);
    }

    @Transactional
    public PaymentOrderDto createSubscriptionOrder(UUID orgId, UUID actorUserId, CreateSubscriptionOrderRequest req) {
        Map<String, Object> row;
        try {
            row = jdbcTemplate.queryForMap(
                    "SELECT id, amount_minor, currency, status FROM subscription_invoices WHERE id = ? AND organization_id = ?",
                    req.invoiceId(),
                    orgId
            );
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Subscription invoice not found.");
        }

        long amountMinor = ((Number) row.get("amount_minor")).longValue();
        String currency = String.valueOf(row.get("currency"));
        String gwOrderId = gateway.createGatewayOrder(amountMinor, currency, req.invoiceId().toString());
        Instant now = Instant.now();

        PaymentOrderEntity order = orderRepo.save(new PaymentOrderEntity(
                UUID.randomUUID(),
                orgId,
                "SUBSCRIPTION",
                "SUBSCRIPTION_INVOICE",
                req.invoiceId(),
                null,
                req.payerName(),
                req.payerEmail(),
                amountMinor,
                currency,
                gateway.providerCode(),
                gwOrderId,
                now.plus(30, ChronoUnit.MINUTES),
                now
        ));
        auditService.record(orgId, actorUserId, "SUBSCRIPTION_ORDER_CREATED", "PAYMENT_ORDER", order.getId().toString(), null);
        return toDto(order);
    }

    @Transactional
    public PaymentOrderDto verifyCheckout(UUID orgId, UUID orderId, UUID actorUserId, VerifyPaymentRequest req) {
        PaymentOrderEntity order = orderRepo.findByIdAndOrganizationId(orderId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment order not found."));
        if ("PAID".equals(order.getStatus())) {
            return toDto(order);
        }
        if (!gateway.verifyCheckoutSignature(order.getGatewayOrderId(), req.gatewayPaymentId(), req.signature())) {
            txRepo.save(new PaymentTransactionEntity(
                    UUID.randomUUID(), order.getId(), orgId, req.gatewayPaymentId(),
                    req.paymentMethod() != null ? req.paymentMethod() : "UPI",
                    order.getAmountMinor(), order.getCurrency(), "FAILED", false, "Invalid HMAC signature", Instant.now()
            ));
            order.markFailed(Instant.now());
            orderRepo.save(order);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment signature verification failed.");
        }

        return captureOrder(order, req.gatewayPaymentId(), req.paymentMethod() != null ? req.paymentMethod() : "UPI", actorUserId);
    }

    /**
     * Dev/Test helper returning server-computed sandbox checkout signature (strictly blocked outside dev/test profiles).
     */
    @Transactional(readOnly = true)
    public Map<String, String> generateDevCheckoutSignature(UUID orgId, UUID orderId, String gatewayPaymentId) {
        if (!environment.acceptsProfiles(Profiles.of("dev", "test"))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Endpoint unavailable.");
        }
        PaymentOrderEntity order = orderRepo.findByIdAndOrganizationId(orderId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment order not found."));
        String sig = hmacProvider.signCheckoutForDevTest(order.getGatewayOrderId(), gatewayPaymentId);
        return Map.of("gatewayOrderId", order.getGatewayOrderId(), "gatewayPaymentId", gatewayPaymentId, "signature", sig);
    }

    @Transactional
    public Map<String, String> handleRazorpayWebhook(String rawBody, String signatureHeader) {
        if (!gateway.verifyWebhookSignature(rawBody, signatureHeader)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid Razorpay webhook signature.");
        }
        try {
            JsonNode root = objectMapper.readTree(rawBody);
            String eventId = root.path("id").asText("");
            String eventType = root.path("event").asText("");
            if (eventId.isBlank() || eventType.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Missing event id or event type.");
            }
            if (webhookRepo.existsByEventId(eventId)) {
                return Map.of("status", "ALREADY_PROCESSED", "eventId", eventId);
            }

            webhookRepo.saveAndFlush(new PaymentWebhookEventEntity(
                    UUID.randomUUID(),
                    "RAZORPAY",
                    eventId,
                    eventType,
                    TokenHashUtil.sha256Hex(rawBody.getBytes(StandardCharsets.UTF_8)),
                    Instant.now()
            ));

            if ("payment.captured".equals(eventType)) {
                JsonNode paymentEntity = root.path("payload").path("payment").path("entity");
                String gwOrderId = paymentEntity.path("order_id").asText("");
                String gwPaymentId = paymentEntity.path("id").asText("");
                String method = paymentEntity.path("method").asText("UPI").toUpperCase(Locale.ROOT);
                orderRepo.findByGatewayOrderId(gwOrderId).ifPresent(order -> {
                    if (!"PAID".equals(order.getStatus())) {
                        captureOrder(order, gwPaymentId, method, null);
                    }
                });
            }
            return Map.of("status", "PROCESSED", "eventId", eventId);
        } catch (ResponseStatusException rse) {
            throw rse;
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Malformed webhook payload.");
        }
    }

    @Transactional
    public RefundDto issueRefund(UUID orgId, UUID orderId, UUID actorUserId, IssueRefundRequest req) {
        PaymentOrderEntity order = orderRepo.findByIdAndOrganizationId(orderId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment order not found."));
        if (!"PAID".equals(order.getStatus()) && !"REFUNDED".equals(order.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only PAID orders can be refunded.");
        }

        long alreadyRefunded = refundRepo.findByPaymentOrderId(orderId).stream()
                .mapToLong(RefundEntity::getAmountMinor)
                .sum();
        if (alreadyRefunded + req.amountMinor() > order.getAmountMinor()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Refund amount exceeds captured payment amount (" + order.getAmountMinor() + " minor units).");
        }

        String gwRefundId = gateway.issueRefund(order.getGatewayOrderId(), req.amountMinor(), req.reason());
        Instant now = Instant.now();
        RefundEntity refund = refundRepo.saveAndFlush(new RefundEntity(
                UUID.randomUUID(), orderId, orgId, gwRefundId, req.amountMinor(), req.reason().trim(), actorUserId, now
        ));

        ledgerRepo.save(new FinancialLedgerEntryEntity(
                UUID.randomUUID(), orgId, order.getDomain(), "DEBIT_REFUND", orderId,
                req.amountMinor(), order.getCurrency(), "Refund: " + req.reason().trim(), now
        ));

        if (alreadyRefunded + req.amountMinor() == order.getAmountMinor()) {
            order.markRefunded(now);
            orderRepo.save(order);
            if ("ENTRY_FEE".equals(order.getDomain()) && "REGISTRATION".equals(order.getReferenceType())) {
                registrationService.markPaymentRefunded(orgId, order.getReferenceId(), actorUserId);
            }
        }
        auditService.record(orgId, actorUserId, "PAYMENT_REFUNDED", "PAYMENT_ORDER", orderId.toString(), null);
        return new RefundDto(refund.getId(), refund.getPaymentOrderId(), refund.getGatewayRefundId(),
                refund.getAmountMinor(), refund.getReason(), refund.getStatus(), refund.getCreatedAt());
    }

    @Transactional(readOnly = true)
    public PaymentsDashboardDto getDashboard(UUID orgId, String domainFilter) {
        String dom = domainFilter == null ? "" : domainFilter.trim().toUpperCase(Locale.ROOT);
        List<PaymentOrderDto> orders = orderRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId).stream()
                .filter(o -> dom.isEmpty() || "ALL".equals(dom) || dom.equals(o.getDomain()))
                .map(this::toDto)
                .toList();
        List<RefundDto> refunds = refundRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId).stream()
                .map(r -> new RefundDto(r.getId(), r.getPaymentOrderId(), r.getGatewayRefundId(),
                        r.getAmountMinor(), r.getReason(), r.getStatus(), r.getCreatedAt()))
                .toList();
        List<LedgerEntryDto> ledger = ledgerRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId).stream()
                .filter(l -> dom.isEmpty() || "ALL".equals(dom) || dom.equals(l.getLedgerDomain()))
                .map(l -> new LedgerEntryDto(l.getId(), l.getLedgerDomain(), l.getEntryType(),
                        l.getPaymentOrderId(), l.getAmountMinor(), l.getCurrency(), l.getDescription(), l.getCreatedAt()))
                .toList();

        long successful = orders.stream().filter(o -> "PAID".equals(o.status()) || "REFUNDED".equals(o.status())).mapToLong(PaymentOrderDto::amountMinor).sum();
        long pending = orders.stream().filter(o -> "CREATED".equals(o.status()) || "PENDING".equals(o.status())).mapToLong(PaymentOrderDto::amountMinor).sum();
        long failed = orders.stream().filter(o -> "FAILED".equals(o.status())).mapToLong(PaymentOrderDto::amountMinor).sum();
        long refundedTotal = refunds.stream().mapToLong(RefundDto::amountMinor).sum();
        long paidCount = orders.stream().filter(o -> "PAID".equals(o.status()) || "REFUNDED".equals(o.status())).count();
        long totalAttempts = orders.size();
        double rate = totalAttempts == 0 ? 100.0 : Math.round((paidCount * 1000.0) / totalAttempts) / 10.0;

        long entryFeeNet = computeDomainNet(orgId, "ENTRY_FEE");
        long subNet = computeDomainNet(orgId, "SUBSCRIPTION");

        return new PaymentsDashboardDto(
                successful + pending, successful, pending, failed, refundedTotal, paidCount, rate,
                entryFeeNet, subNet, orders, refunds, ledger
        );
    }

    @Transactional(readOnly = true)
    public PaymentOrderDto getOrder(UUID orgId, UUID orderId) {
        return toDto(orderRepo.findByIdAndOrganizationId(orderId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment order not found.")));
    }

    @Transactional(readOnly = true)
    public String exportSafeCsv(UUID orgId) {
        StringBuilder sb = new StringBuilder("order_id,gateway_order_id,domain,payer,amount_minor,currency,status,created_at\n");
        for (PaymentOrderEntity o : orderRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId)) {
            sb.append(o.getId()).append(',')
              .append(csvSafe(o.getGatewayOrderId())).append(',')
              .append(csvSafe(o.getDomain())).append(',')
              .append(csvSafe(o.getPayerName() != null ? o.getPayerName() : "")).append(',')
              .append(o.getAmountMinor()).append(',')
              .append(csvSafe(o.getCurrency())).append(',')
              .append(csvSafe(o.getStatus())).append(',')
              .append(o.getCreatedAt()).append('\n');
        }
        return sb.toString();
    }

    private PaymentOrderDto captureOrder(PaymentOrderEntity order, String gwPaymentId, String method, UUID actorUserId) {
        Instant now = Instant.now();
        if (!txRepo.existsByGatewayPaymentId(gwPaymentId)) {
            txRepo.save(new PaymentTransactionEntity(
                    UUID.randomUUID(), order.getId(), order.getOrganizationId(), gwPaymentId,
                    method, order.getAmountMinor(), order.getCurrency(), "CAPTURED", true, null, now
            ));
        }
        order.markPaid(now);
        orderRepo.save(order);
        ledgerRepo.save(new FinancialLedgerEntryEntity(
                UUID.randomUUID(), order.getOrganizationId(), order.getDomain(), "CREDIT_CAPTURE", order.getId(),
                order.getAmountMinor(), order.getCurrency(), "Captured " + order.getReferenceType() + " " + order.getReferenceId(), now
        ));
        if ("ENTRY_FEE".equals(order.getDomain()) && "REGISTRATION".equals(order.getReferenceType())) {
            registrationService.markPaidAndApprove(order.getOrganizationId(), order.getReferenceId(), actorUserId);
        }
        auditService.record(order.getOrganizationId(), actorUserId, "PAYMENT_CAPTURED", "PAYMENT_ORDER", order.getId().toString(), null);
        return toDto(order);
    }

    private long computeDomainNet(UUID orgId, String domain) {
        long net = 0;
        for (FinancialLedgerEntryEntity e : ledgerRepo.findByOrganizationIdAndLedgerDomainOrderByCreatedAtDesc(orgId, domain)) {
            net += "CREDIT_CAPTURE".equals(e.getEntryType()) ? e.getAmountMinor() : -e.getAmountMinor();
        }
        return net;
    }

    private String csvSafe(String raw) {
        String s = raw == null ? "" : raw.replace("\"", "\"\"");
        if (!s.isEmpty() && DANGEROUS_CSV_PREFIXES.contains(s.charAt(0))) {
            s = "'" + s;
        }
        return "\"" + s + "\"";
    }

    private PaymentOrderDto toDto(PaymentOrderEntity o) {
        return new PaymentOrderDto(
                o.getId(), o.getOrganizationId(), o.getDomain(), o.getReferenceType(), o.getReferenceId(),
                o.getTournamentId(), o.getPayerName(), o.getPayerEmail(), o.getAmountMinor(),
                o.getCurrency(), o.getGatewayProvider(), o.getGatewayOrderId(), o.getStatus(),
                o.getPaidAt(), o.getCreatedAt()
        );
    }

    private static final java.util.Set<Character> DANGEROUS_CSV_PREFIXES = java.util.Set.of('=', '+', '-', '@', '\t', '\r');
}
