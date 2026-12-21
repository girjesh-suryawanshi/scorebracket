-- V007: Database-driven SaaS subscription plans, entitlements, subscriptions, usage, and invoices
CREATE TABLE subscription_plans (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code          VARCHAR(64) NOT NULL UNIQUE,
    name          VARCHAR(120) NOT NULL,
    description   TEXT,
    billing_cycle VARCHAR(32) NOT NULL,
    price_minor   BIGINT NOT NULL CHECK (price_minor >= 0),
    currency      VARCHAR(3) NOT NULL DEFAULT 'INR',
    trial_days    INTEGER NOT NULL DEFAULT 0 CHECK (trial_days >= 0),
    grace_days    INTEGER NOT NULL DEFAULT 7 CHECK (grace_days >= 0),
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    is_public     BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order    INTEGER NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE plan_entitlements (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id         UUID NOT NULL REFERENCES subscription_plans (id) ON DELETE CASCADE,
    entitlement_key VARCHAR(80) NOT NULL,
    limit_value     BIGINT,
    is_enabled      BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (plan_id, entitlement_key)
);

CREATE TABLE subscriptions (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id      UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    plan_id              UUID NOT NULL REFERENCES subscription_plans (id),
    status               VARCHAR(32) NOT NULL,
    current_period_start TIMESTAMPTZ NOT NULL,
    current_period_end   TIMESTAMPTZ NOT NULL,
    grace_ends_at        TIMESTAMPTZ,
    cancelled_at         TIMESTAMPTZ,
    version              BIGINT NOT NULL DEFAULT 0,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_subscriptions_org_status ON subscriptions (organization_id, status);

CREATE TABLE subscription_usage (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    subscription_id UUID NOT NULL REFERENCES subscriptions (id) ON DELETE CASCADE,
    metric_key      VARCHAR(80) NOT NULL,
    current_value   BIGINT NOT NULL DEFAULT 0 CHECK (current_value >= 0),
    period_start    TIMESTAMPTZ NOT NULL,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (subscription_id, metric_key, period_start)
);

CREATE TABLE subscription_invoices (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    subscription_id UUID NOT NULL REFERENCES subscriptions (id) ON DELETE CASCADE,
    invoice_number  VARCHAR(64) NOT NULL UNIQUE,
    amount_minor    BIGINT NOT NULL CHECK (amount_minor >= 0),
    currency        VARCHAR(3) NOT NULL DEFAULT 'INR',
    status          VARCHAR(32) NOT NULL,
    issued_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    paid_at         TIMESTAMPTZ
);
CREATE INDEX idx_subscription_invoices_org ON subscription_invoices (organization_id, issued_at DESC);
