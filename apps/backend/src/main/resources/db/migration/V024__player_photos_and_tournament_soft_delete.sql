-- V024: Player portrait photo asset tracking & tournament soft-archive metadata
ALTER TABLE players
    ADD COLUMN IF NOT EXISTS photo_asset_id UUID;

ALTER TABLE tournaments
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS deleted_by_user_id UUID;

CREATE INDEX IF NOT EXISTS idx_tournaments_org_active
    ON tournaments (organization_id, created_at DESC)
    WHERE deleted_at IS NULL;
