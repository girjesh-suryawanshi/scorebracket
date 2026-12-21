# Phase 10 — Payments and Financial Management

**Status:** `PLANNED` (**Commercial/Legal Blocker:** Requires ADR-006 settlement & refund policy approval before production)

## Scope & Deliverables
- **Flyway Schema:** `payment_orders`, `payment_transactions`, `payment_webhook_events`, `refunds`, `financial_ledger_entries`.
- **Backend (`payments`, `subscriptions`, `registrations`):**
  - `PaymentGatewayProvider` + Razorpay implementation (and sandbox/mock provider restricted to `dev`/`test` profiles).
  - Entry-fee order creation, server-side signature verification, raw-body webhook handler (`X-Razorpay-Signature`, `payment_webhook_events` idempotency), automatic registration payment confirmation (`PENDING` -> `PAID`), expired reservation handling.
  - Subscription checkout/invoice payment flow cleanly isolated in `SUBSCRIPTION` ledger domain from `ENTRY_FEE` domain.
  - Refund workflow (capped at settled amount), receipt download, reconciliation summary & CSV/Excel export (formula-safe).
- **Frontend (`payments/`):**
  - `/app/payments` ([002-payments-billing-dashboard.png](../../design/ui-reference-images/07-payments/002-payments-billing-dashboard.png)) with Transactions, Entry Fee Settings, Refunds, Payout & Reports, Payment Methods tabs; `/app/checkout/:orderId` & `/app/checkout/result`.

## Verification & Exit Gate
- Webhook invalid-signature rejection, duplicate webhook replay idempotency, over-refund rejection, and domain separation ledger reconciliation tests pass against Razorpay sandbox.
- Playwright payment & refund dashboard verification against `002-payments-billing-dashboard.png`.
