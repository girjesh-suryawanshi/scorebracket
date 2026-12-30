-- V031: Player soft-delete support & enhanced Certificate Studio (signatures, background image, org-wide reusable templates)

ALTER TABLE players
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_players_org_active
    ON players (organization_id, deleted_at, created_at DESC);

ALTER TABLE certificate_templates
    ALTER COLUMN tournament_id DROP NOT NULL;

ALTER TABLE certificate_templates
    ADD COLUMN IF NOT EXISTS is_org_reusable BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS signature1_asset_id UUID,
    ADD COLUMN IF NOT EXISTS signature2_asset_id UUID,
    ADD COLUMN IF NOT EXISTS background_image_asset_id UUID,
    ADD COLUMN IF NOT EXISTS background_opacity DOUBLE PRECISION NOT NULL DEFAULT 0.18,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE certificates
    ADD COLUMN IF NOT EXISTS rendered_spec_json TEXT;

CREATE INDEX IF NOT EXISTS idx_cert_templates_org_reusable
    ON certificate_templates (organization_id, is_org_reusable, template_type);
