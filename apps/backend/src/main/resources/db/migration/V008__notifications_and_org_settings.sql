ALTER TABLE organizations
    ADD COLUMN IF NOT EXISTS default_locale VARCHAR(16) NOT NULL DEFAULT 'en-IN',
    ADD COLUMN IF NOT EXISTS brand_color VARCHAR(16) NOT NULL DEFAULT '#0755FF';

CREATE TABLE IF NOT EXISTS in_app_notifications (
    id                UUID PRIMARY KEY,
    organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    recipient_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    category          VARCHAR(48) NOT NULL,
    title             VARCHAR(160) NOT NULL,
    body              TEXT NOT NULL,
    link_route        VARCHAR(255),
    read_at           TIMESTAMPTZ,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_in_app_notifications_org_user
    ON in_app_notifications (organization_id, recipient_user_id, created_at DESC);
