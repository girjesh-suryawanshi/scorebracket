-- V014: Match operations command center state, player check-ins, incidents, and exceptional outcomes
CREATE TABLE match_operations (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id    UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id      UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    match_id           UUID NOT NULL UNIQUE REFERENCES matches (id) ON DELETE CASCADE,
    court_id           UUID REFERENCES courts (id) ON DELETE SET NULL,
    ops_state          VARCHAR(32) NOT NULL DEFAULT 'QUEUED',
    player1_checked_in BOOLEAN NOT NULL DEFAULT FALSE,
    player2_checked_in BOOLEAN NOT NULL DEFAULT FALSE,
    called_at          TIMESTAMPTZ,
    warmup_started_at  TIMESTAMPTZ,
    live_started_at    TIMESTAMPTZ,
    delay_reason       VARCHAR(255),
    notes              TEXT,
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_match_ops_tourney ON match_operations (tournament_id, ops_state);
CREATE INDEX idx_match_ops_court ON match_operations (court_id, ops_state);

CREATE TABLE match_incidents (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id       UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    match_id            UUID NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
    incident_type       VARCHAR(32) NOT NULL,
    severity            VARCHAR(16) NOT NULL DEFAULT 'WARNING',
    description         TEXT NOT NULL,
    recorded_by_user_id UUID REFERENCES users (id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_match_incidents_match ON match_incidents (match_id, created_at DESC);

CREATE TABLE match_exceptional_outcomes (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    match_id            UUID NOT NULL UNIQUE REFERENCES matches (id) ON DELETE CASCADE,
    outcome_type        VARCHAR(32) NOT NULL,
    winner_slot         INT,
    reason              TEXT NOT NULL,
    recorded_by_user_id UUID REFERENCES users (id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
