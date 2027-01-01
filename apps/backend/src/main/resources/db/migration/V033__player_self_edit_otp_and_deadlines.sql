-- V033: Player self-edit deadline on tournaments & passwordless Email-OTP Player Hub sessions

ALTER TABLE tournaments
    ADD COLUMN IF NOT EXISTS player_self_edit_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS player_edit_deadline TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS player_portal_otps (
    id UUID PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    otp_hash VARCHAR(128) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    verified_at TIMESTAMPTZ,
    attempts INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_player_portal_otps_email_created
    ON player_portal_otps (LOWER(email), created_at DESC);

CREATE TABLE IF NOT EXISTS player_portal_sessions (
    id UUID PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    token_hash VARCHAR(128) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_player_portal_sessions_token
    ON player_portal_sessions (token_hash);
