-- V015: Authoritative BWF live scoring sessions, per-game scores, immutable event log, and outbox
CREATE TABLE scoring_sessions (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id       UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id         UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    match_id              UUID NOT NULL UNIQUE REFERENCES matches (id) ON DELETE CASCADE,
    scorer_user_id        UUID REFERENCES users (id),
    version               BIGINT NOT NULL DEFAULT 0,
    best_of_games         INT NOT NULL DEFAULT 3,
    points_to_win         INT NOT NULL DEFAULT 21,
    cap_points            INT NOT NULL DEFAULT 30,
    win_by_two            BOOLEAN NOT NULL DEFAULT TRUE,
    interval_at_points    INT NOT NULL DEFAULT 11,
    is_doubles            BOOLEAN NOT NULL DEFAULT FALSE,
    current_game          INT NOT NULL DEFAULT 1,
    serving_side          INT NOT NULL DEFAULT 1,
    server_member_index   INT NOT NULL DEFAULT 1,
    receiver_member_index INT NOT NULL DEFAULT 1,
    interval_active       BOOLEAN NOT NULL DEFAULT FALSE,
    status                VARCHAR(32) NOT NULL DEFAULT 'IN_PROGRESS',
    winner_slot           INT,
    started_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at          TIMESTAMPTZ,
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE match_games (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id     UUID NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
    game_number  INT NOT NULL,
    side1_points INT NOT NULL DEFAULT 0,
    side2_points INT NOT NULL DEFAULT 0,
    winner_slot  INT,
    completed_at TIMESTAMPTZ,
    UNIQUE (match_id, game_number)
);

CREATE TABLE scoring_events (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id       UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    match_id              UUID NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
    scoring_session_id    UUID NOT NULL REFERENCES scoring_sessions (id) ON DELETE CASCADE,
    client_event_id       UUID NOT NULL,
    sequence_number       BIGINT NOT NULL,
    command_type          VARCHAR(32) NOT NULL,
    side                  INT,
    game_number           INT NOT NULL,
    side1_score           INT NOT NULL,
    side2_score           INT NOT NULL,
    serving_side          INT NOT NULL,
    server_member_index   INT NOT NULL,
    receiver_member_index INT NOT NULL,
    actor_user_id         UUID REFERENCES users (id),
    payload_json          TEXT,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (match_id, client_event_id)
);

CREATE INDEX idx_scoring_events_match_seq ON scoring_events (match_id, sequence_number ASC);

CREATE TABLE outbox_events (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    aggregate_type  VARCHAR(48) NOT NULL,
    aggregate_id    UUID NOT NULL,
    topic           VARCHAR(200) NOT NULL,
    sequence_number BIGINT NOT NULL,
    payload_json    TEXT NOT NULL,
    published_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_outbox_unpub ON outbox_events (published_at, created_at);
