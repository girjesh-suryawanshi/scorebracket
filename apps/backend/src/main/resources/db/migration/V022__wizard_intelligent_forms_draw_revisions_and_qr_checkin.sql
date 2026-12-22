-- V022: Guided wizard preferences, draw revision history, QR check-in sessions, OTP verification & match-specific attendance

ALTER TABLE tournaments
    ADD COLUMN IF NOT EXISTS default_draw_format        VARCHAR(48) NOT NULL DEFAULT 'KNOCKOUT',
    ADD COLUMN IF NOT EXISTS default_separation_mode    VARCHAR(32) NOT NULL DEFAULT 'FIRST_ROUND',
    ADD COLUMN IF NOT EXISTS registration_form_template VARCHAR(64),
    ADD COLUMN IF NOT EXISTS wizard_preferences_json    TEXT;

CREATE TABLE IF NOT EXISTS draw_revisions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id   UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    category_id     UUID NOT NULL REFERENCES tournament_categories (id) ON DELETE CASCADE,
    draw_id         UUID NOT NULL REFERENCES draws (id) ON DELETE CASCADE,
    revision_number INT NOT NULL,
    action          VARCHAR(48) NOT NULL,
    was_published   BOOLEAN NOT NULL DEFAULT FALSE,
    reason          TEXT,
    summary         TEXT,
    snapshot_json   TEXT,
    actor_user_id   UUID REFERENCES users (id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_draw_revisions_draw
    ON draw_revisions (draw_id, revision_number DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS check_in_sessions (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id    UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id      UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    category_id        UUID REFERENCES tournament_categories (id) ON DELETE CASCADE,
    match_id           UUID REFERENCES matches (id) ON DELETE CASCADE,
    scope_type         VARCHAR(24) NOT NULL DEFAULT 'TOURNAMENT',
    title              VARCHAR(160) NOT NULL,
    token              VARCHAR(96) NOT NULL UNIQUE,
    verification_mode  VARCHAR(32) NOT NULL DEFAULT 'FLEXIBLE',
    is_active          BOOLEAN NOT NULL DEFAULT TRUE,
    starts_at          TIMESTAMPTZ,
    closes_at          TIMESTAMPTZ,
    expires_at         TIMESTAMPTZ,
    revoked_at         TIMESTAMPTZ,
    scan_count         BIGINT NOT NULL DEFAULT 0,
    created_by_user_id UUID REFERENCES users (id),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_check_in_sessions_tourney
    ON check_in_sessions (tournament_id, scope_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_check_in_sessions_token
    ON check_in_sessions (token)
    WHERE revoked_at IS NULL;

ALTER TABLE check_in_records
    ADD COLUMN IF NOT EXISTS tournament_id       UUID REFERENCES tournaments (id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS category_id         UUID REFERENCES tournament_categories (id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS check_in_session_id UUID REFERENCES check_in_sessions (id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS check_in_method     VARCHAR(32) NOT NULL DEFAULT 'MANUAL',
    ADD COLUMN IF NOT EXISTS verification_method VARCHAR(32),
    ADD COLUMN IF NOT EXISTS correction_reason   TEXT;

UPDATE check_in_records c
SET tournament_id = r.tournament_id,
    category_id = r.category_id
FROM registrations r
WHERE r.id = c.registration_id
  AND c.tournament_id IS NULL;

CREATE TABLE IF NOT EXISTS check_in_otp_challenges (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id      UUID NOT NULL REFERENCES check_in_sessions (id) ON DELETE CASCADE,
    registration_id UUID NOT NULL REFERENCES registrations (id) ON DELETE CASCADE,
    contact_hint    VARCHAR(64) NOT NULL,
    otp_hash        VARCHAR(128) NOT NULL,
    attempts        INT NOT NULL DEFAULT 0,
    expires_at      TIMESTAMPTZ NOT NULL,
    consumed_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_check_in_otp_session_reg
    ON check_in_otp_challenges (session_id, registration_id, created_at DESC);

CREATE TABLE IF NOT EXISTS match_check_in_records (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id      UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id        UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    match_id             UUID NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
    registration_id      UUID NOT NULL REFERENCES registrations (id) ON DELETE CASCADE,
    session_id           UUID REFERENCES check_in_sessions (id) ON DELETE SET NULL,
    checked_in_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    verification_method  VARCHAR(32) NOT NULL DEFAULT 'QR_MATCH_CHECKIN',
    checked_in_by_user_id UUID REFERENCES users (id),
    notes                VARCHAR(255),
    UNIQUE (match_id, registration_id)
);

CREATE INDEX IF NOT EXISTS idx_match_check_ins_match
    ON match_check_in_records (match_id, checked_in_at DESC);
