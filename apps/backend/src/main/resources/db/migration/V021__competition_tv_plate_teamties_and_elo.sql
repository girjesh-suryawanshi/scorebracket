-- V021: Draw separation, rest timer defaults, shuttle counter, plate brackets, partner pool, withdrawals, team ties, and ELO ratings

ALTER TABLE tournaments
    ADD COLUMN IF NOT EXISTS default_rest_minutes INT NOT NULL DEFAULT 15;

ALTER TABLE registrations
    ADD COLUMN IF NOT EXISTS partner_wanted BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS partner_notes  VARCHAR(200);

ALTER TABLE matches
    ADD COLUMN IF NOT EXISTS bracket_stage VARCHAR(24) NOT NULL DEFAULT 'MAIN';

CREATE INDEX IF NOT EXISTS idx_matches_cat_stage_round
    ON matches (category_id, bracket_stage, round_number, match_order);

ALTER TABLE scoring_sessions
    ADD COLUMN IF NOT EXISTS shuttles_used INT NOT NULL DEFAULT 0;

ALTER TABLE players
    ADD COLUMN IF NOT EXISTS elo_rating     INT NOT NULL DEFAULT 1200,
    ADD COLUMN IF NOT EXISTS matches_played INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS matches_won    INT NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS player_rating_history (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id   UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    category_id     UUID NOT NULL REFERENCES tournament_categories (id) ON DELETE CASCADE,
    player_id       UUID NOT NULL REFERENCES players (id) ON DELETE CASCADE,
    match_id        UUID NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
    old_elo         INT NOT NULL,
    new_elo         INT NOT NULL,
    delta           INT NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (player_id, match_id)
);

CREATE INDEX IF NOT EXISTS idx_rating_history_player
    ON player_rating_history (player_id, created_at DESC);

CREATE TABLE IF NOT EXISTS registration_withdrawal_requests (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id   UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    registration_id UUID NOT NULL REFERENCES registrations (id) ON DELETE CASCADE,
    reason          VARCHAR(300),
    status          VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    requested_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at     TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS team_tie_configs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    category_id     UUID NOT NULL UNIQUE REFERENCES tournament_categories (id) ON DELETE CASCADE,
    tie_format      VARCHAR(32) NOT NULL DEFAULT '3S_2D',
    best_of_rubbers INT NOT NULL DEFAULT 5,
    rubbers_json    TEXT NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS team_ties (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id        UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id          UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    category_id            UUID NOT NULL REFERENCES tournament_categories (id) ON DELETE CASCADE,
    tie_code               VARCHAR(32) NOT NULL,
    round_number           INT NOT NULL DEFAULT 1,
    round_name             VARCHAR(64) NOT NULL,
    tie_order              INT NOT NULL DEFAULT 1,
    team1_registration_id  UUID REFERENCES registrations (id) ON DELETE SET NULL,
    team2_registration_id  UUID REFERENCES registrations (id) ON DELETE SET NULL,
    team1_name             VARCHAR(160) NOT NULL,
    team2_name             VARCHAR(160) NOT NULL,
    team1_score            INT NOT NULL DEFAULT 0,
    team2_score            INT NOT NULL DEFAULT 0,
    winner_registration_id UUID REFERENCES registrations (id) ON DELETE SET NULL,
    court_id               UUID REFERENCES courts (id) ON DELETE SET NULL,
    status                 VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_team_ties_cat
    ON team_ties (category_id, round_number, tie_order);

CREATE TABLE IF NOT EXISTS team_tie_rubbers (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tie_id          UUID NOT NULL REFERENCES team_ties (id) ON DELETE CASCADE,
    rubber_order    INT NOT NULL,
    rubber_code     VARCHAR(24) NOT NULL,
    rubber_type     VARCHAR(16) NOT NULL,
    team1_lineup    VARCHAR(200),
    team2_lineup    VARCHAR(200),
    score_summary   VARCHAR(120),
    winner_side     INT,
    status          VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tie_id, rubber_order)
);
