-- V032: Certificate WhatsApp & hybrid share tracking columns

ALTER TABLE certificates
    ADD COLUMN IF NOT EXISTS share_status VARCHAR(32) NOT NULL DEFAULT 'NOT_SHARED',
    ADD COLUMN IF NOT EXISTS last_share_channel VARCHAR(32),
    ADD COLUMN IF NOT EXISTS shared_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS share_opened_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS share_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS shared_by_user_id UUID,
    ADD COLUMN IF NOT EXISTS last_shared_phone VARCHAR(32);

CREATE INDEX IF NOT EXISTS idx_certificates_tournament_share_status
    ON certificates (tournament_id, share_status);
