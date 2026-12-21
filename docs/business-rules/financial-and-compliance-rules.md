# Financial, Security & Compliance Rules

## 1. Strict Revenue Domain Separation
1. **SaaS Subscription Domain (`SUBSCRIPTION`):** Organization plan fees, upgrades/downgrades, prorations/renewals, and `subscription_invoices`. Controlled by Platform Super Admin & Org Owner.
2. **Organizer Entry Fee Domain (`ENTRY_FEE`):** Player registration fees per category, Razorpay `payment_orders` / `payment_transactions`, `refunds`, and `financial_ledger_entries`.
- Never commingle subscription revenue metrics with tournament entry fee collections in KPIs, ledger entries, or exports.
- All monetary amounts use integer minor units (`BIGINT` paise) + ISO 4217 currency code (`INR`). Never use `float`/`double`.

## 2. Payment Verification & Refund Rules
- Frontend Razorpay Checkout callback (`razorpay_payment_id`, `razorpay_signature`) **never** marks a registration or invoice `PAID` on its own; backend verifies HMAC-SHA256 signature against server-fetched order amount/currency and reconciles with `payment.captured` / `order.paid` webhook events.
- Webhooks read the **raw HTTP request body**, validate `X-Razorpay-Signature`, persist `payment_webhook_events` by unique `provider_event_id` for idempotency, and reject invalid signatures with `401`/`400`.
- Refunds validate `sum(refunds.amount_minor) <= settled_transaction.amount_minor` transactionally and update ledger + registration status atomically.
- **Launch Blocker:** Production Razorpay credentials, settlement/Route configuration, and legal terms for organizer payouts must be approved before production go-live.

## 3. Security, Privacy & Minor Protection
- Passwords hashed with Argon2id (or BCrypt strength >= 12); reset & email verification tokens stored hashed (`SHA-256`), single-use, short-lived.
- Sessions stored server-side (`sessions` + Redis cache), sent as `HttpOnly; Secure; SameSite=Lax` cookies with CSRF token verification on state-changing requests.
- Rate limits (Redis token bucket) on `/auth/login`, `/auth/forgot-password`, `/auth/register-organization`, `/public/contact`, and `/public/registrations`.
- **Uploads:** Allowlist MIME types (`image/png`, `image/jpeg`, `image/webp`, `text/csv`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`), max size checks, magic-byte inspection, randomized S3 object keys under `orgs/{orgId}/...`.
- **Exports:** CSV/Excel exports sanitize leading `=`, `+`, `-`, `@`, `\t`, `\r` cells to prevent formula injection.
- **Minor Protection (DPDP Act Readiness):** Categories or registrants under `18` years old require guardian name, guardian contact, and timestamped `consent_records`. Public portals and public APIs never expose minor phone numbers, emails, addresses, or full DOB. Legal review is an explicit Phase 19 release gate.
