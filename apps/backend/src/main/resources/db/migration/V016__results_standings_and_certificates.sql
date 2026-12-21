-- V016: Authoritative standings, category finalization lock, branded certificate templates, and QR certificates
CREATE TABLE category_finalizations (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id      UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id        UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    category_id          UUID NOT NULL UNIQUE REFERENCES tournament_categories (id) ON DELETE CASCADE,
    is_locked            BOOLEAN NOT NULL DEFAULT TRUE,
    finalized_by_user_id UUID REFERENCES users (id),
    finalized_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    unfinalized_reason   TEXT
);

CREATE TABLE standings (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id  UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id    UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    category_id      UUID NOT NULL REFERENCES tournament_categories (id) ON DELETE CASCADE,
    registration_id  UUID NOT NULL REFERENCES registrations (id) ON DELETE CASCADE,
    participant_name VARCHAR(200) NOT NULL,
    rank_position    INT NOT NULL,
    award_label      VARCHAR(64),
    matches_played   INT NOT NULL DEFAULT 0,
    matches_won      INT NOT NULL DEFAULT 0,
    matches_lost     INT NOT NULL DEFAULT 0,
    games_won        INT NOT NULL DEFAULT 0,
    games_lost       INT NOT NULL DEFAULT 0,
    points_for       INT NOT NULL DEFAULT 0,
    points_against   INT NOT NULL DEFAULT 0,
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (category_id, registration_id)
);

CREATE INDEX idx_standings_cat_rank ON standings (category_id, rank_position);

CREATE TABLE certificate_templates (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id   UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    name            VARCHAR(140) NOT NULL,
    template_type   VARCHAR(32) NOT NULL DEFAULT 'WINNER',
    title_text      VARCHAR(180) NOT NULL DEFAULT 'Certificate of Achievement',
    subtitle_text   VARCHAR(255) NOT NULL DEFAULT 'Presented in recognition of excellence on court',
    primary_color   VARCHAR(16) NOT NULL DEFAULT '#0755FF',
    accent_color    VARCHAR(16) NOT NULL DEFAULT '#F4B400',
    show_qr         BOOLEAN NOT NULL DEFAULT TRUE,
    director_label  VARCHAR(120) NOT NULL DEFAULT 'Tournament Director',
    referee_label   VARCHAR(120) NOT NULL DEFAULT 'Chief Referee',
    status          VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE certificates (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id   UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id     UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    category_id       UUID REFERENCES tournament_categories (id) ON DELETE SET NULL,
    registration_id   UUID REFERENCES registrations (id) ON DELETE SET NULL,
    template_id       UUID REFERENCES certificate_templates (id) ON DELETE SET NULL,
    verification_code VARCHAR(64) NOT NULL UNIQUE,
    recipient_name    VARCHAR(200) NOT NULL,
    award_title       VARCHAR(160) NOT NULL,
    category_name     VARCHAR(160),
    status            VARCHAR(32) NOT NULL DEFAULT 'ISSUED',
    revoked_reason    TEXT,
    revoked_at        TIMESTAMPTZ,
    issued_by_user_id UUID REFERENCES users (id),
    issued_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_certificates_tourney ON certificates (tournament_id, issued_at DESC);
