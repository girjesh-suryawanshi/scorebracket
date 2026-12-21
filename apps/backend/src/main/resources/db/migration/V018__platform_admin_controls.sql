-- V018: Platform super administration controls (org suspension metadata & non-corrupting versioned subscription plans)
ALTER TABLE organizations
    ADD COLUMN IF NOT EXISTS suspended_reason TEXT,
    ADD COLUMN IF NOT EXISTS suspended_at     TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS suspended_by     UUID REFERENCES users (id);

ALTER TABLE subscription_plans
    ADD COLUMN IF NOT EXISTS plan_version  INT NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS superseded_by UUID REFERENCES subscription_plans (id),
    ADD COLUMN IF NOT EXISTS updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE subscription_plans
    DROP CONSTRAINT IF EXISTS subscription_plans_code_key;

CREATE UNIQUE INDEX IF NOT EXISTS uk_subscription_plans_active_code
    ON subscription_plans (code)
    WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_desc
    ON audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_action_created
    ON audit_logs (action, created_at DESC);
