-- V011: Payment orders, transactions, idempotent webhooks, refunds, and domain-isolated financial ledger
CREATE TABLE payment_orders (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id  UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    domain           VARCHAR(32) NOT NULL,
    reference_type   VARCHAR(48) NOT NULL,
    reference_id     UUID NOT NULL,
    tournament_id    UUID REFERENCES tournaments (id) ON DELETE SET NULL,
    payer_name       VARCHAR(140),
    payer_email      VARCHAR(180),
    amount_minor     BIGINT NOT NULL CHECK (amount_minor > 0),
    currency         VARCHAR(8) NOT NULL DEFAULT 'INR',
    gateway_provider VARCHAR(32) NOT NULL,
    gateway_order_id VARCHAR(128) NOT NULL UNIQUE,
    status           VARCHAR(32) NOT NULL DEFAULT 'CREATED',
    expires_at       TIMESTAMPTZ,
    paid_at          TIMESTAMPTZ,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payment_orders_org_domain ON payment_orders (organization_id, domain, created_at DESC);

CREATE TABLE payment_transactions (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_order_id   UUID NOT NULL REFERENCES payment_orders (id) ON DELETE CASCADE,
    organization_id    UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    gateway_payment_id VARCHAR(128) UNIQUE,
    payment_method     VARCHAR(48) NOT NULL DEFAULT 'UPI',
    amount_minor       BIGINT NOT NULL CHECK (amount_minor > 0),
    currency           VARCHAR(8) NOT NULL DEFAULT 'INR',
    status             VARCHAR(32) NOT NULL,
    verified_signature BOOLEAN NOT NULL DEFAULT FALSE,
    failure_reason     VARCHAR(255),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE payment_webhook_events (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gateway_provider VARCHAR(32) NOT NULL,
    event_id         VARCHAR(160) NOT NULL UNIQUE,
    event_type       VARCHAR(80) NOT NULL,
    payload_sha256   VARCHAR(64) NOT NULL,
    processed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE refunds (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_order_id     UUID NOT NULL REFERENCES payment_orders (id) ON DELETE CASCADE,
    organization_id      UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    gateway_refund_id    VARCHAR(128) UNIQUE,
    amount_minor         BIGINT NOT NULL CHECK (amount_minor > 0),
    reason               VARCHAR(255) NOT NULL,
    status               VARCHAR(32) NOT NULL DEFAULT 'PROCESSED',
    initiated_by_user_id UUID REFERENCES users (id),
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE financial_ledger_entries (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id  UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    ledger_domain    VARCHAR(32) NOT NULL,
    entry_type       VARCHAR(32) NOT NULL,
    payment_order_id UUID REFERENCES payment_orders (id),
    amount_minor     BIGINT NOT NULL CHECK (amount_minor > 0),
    currency         VARCHAR(8) NOT NULL DEFAULT 'INR',
    description      VARCHAR(255) NOT NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_financial_ledger_org_domain ON financial_ledger_entries (organization_id, ledger_domain, created_at DESC);
