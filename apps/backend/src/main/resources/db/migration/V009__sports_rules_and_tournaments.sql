-- V009: Sport rule sets, tournaments, categories, category rule sets, tournament staff, and status history
CREATE TABLE sport_rule_sets (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sport_id   UUID NOT NULL REFERENCES sports (id),
    code       VARCHAR(64) NOT NULL UNIQUE,
    name       VARCHAR(160) NOT NULL,
    version    INT NOT NULL DEFAULT 1,
    is_system  BOOLEAN NOT NULL DEFAULT TRUE,
    rules_json TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO sport_rule_sets (id, sport_id, code, name, version, is_system, rules_json)
SELECT
    '00000000-0000-0000-0000-000000000101',
    s.id,
    'badminton_bwf_3x21_v1',
    'BWF Standard — Best of 3 Games to 21 Points',
    1,
    TRUE,
    '{"bestOfGames":3,"pointsToWin":21,"winByTwo":true,"capPoints":30,"changeEndsAfterGame":true,"intervalAtPoints":11,"defaultMatchMinutes":45}'
FROM sports s WHERE s.code = 'BADMINTON'
ON CONFLICT (code) DO NOTHING;

INSERT INTO sport_rule_sets (id, sport_id, code, name, version, is_system, rules_json)
SELECT
    '00000000-0000-0000-0000-000000000102',
    s.id,
    'badminton_club_3x15_v1',
    'Club Rapid — Best of 3 Games to 15 Points',
    1,
    TRUE,
    '{"bestOfGames":3,"pointsToWin":15,"winByTwo":true,"capPoints":21,"changeEndsAfterGame":true,"intervalAtPoints":8,"defaultMatchMinutes":30}'
FROM sports s WHERE s.code = 'BADMINTON'
ON CONFLICT (code) DO NOTHING;

CREATE TABLE tournaments (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id      UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    sport_id             UUID NOT NULL REFERENCES sports (id),
    rule_set_id          UUID REFERENCES sport_rule_sets (id),
    name                 VARCHAR(180) NOT NULL,
    slug                 VARCHAR(180) NOT NULL UNIQUE,
    description          TEXT,
    level                VARCHAR(48) NOT NULL DEFAULT 'CLUB',
    tournament_type      VARCHAR(48) NOT NULL DEFAULT 'OPEN',
    tags_json            TEXT,
    venue_name           VARCHAR(180),
    city                 VARCHAR(100),
    country              VARCHAR(80) NOT NULL DEFAULT 'India',
    timezone             VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    start_date           DATE,
    end_date             DATE,
    registration_opens_at  TIMESTAMPTZ,
    registration_closes_at TIMESTAMPTZ,
    max_players          INT,
    allow_waitlist       BOOLEAN NOT NULL DEFAULT TRUE,
    is_public            BOOLEAN NOT NULL DEFAULT TRUE,
    banner_asset_id      UUID REFERENCES file_assets (id),
    logo_asset_id        UUID REFERENCES file_assets (id),
    current_wizard_step  INT NOT NULL DEFAULT 1,
    status               VARCHAR(48) NOT NULL DEFAULT 'DRAFT',
    published_at         TIMESTAMPTZ,
    created_by_user_id   UUID REFERENCES users (id),
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tournaments_org_status ON tournaments (organization_id, status);

CREATE TABLE tournament_categories (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id   UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    code            VARCHAR(32) NOT NULL,
    name            VARCHAR(140) NOT NULL,
    discipline      VARCHAR(32) NOT NULL,
    match_format    VARCHAR(16) NOT NULL,
    gender          VARCHAR(24) NOT NULL,
    age_group       VARCHAR(48) NOT NULL DEFAULT 'OPEN',
    draw_format     VARCHAR(48) NOT NULL DEFAULT 'KNOCKOUT',
    max_entries     INT NOT NULL DEFAULT 32 CHECK (max_entries >= 2),
    entry_fee_minor BIGINT NOT NULL DEFAULT 0 CHECK (entry_fee_minor >= 0),
    currency        VARCHAR(8) NOT NULL DEFAULT 'INR',
    status          VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    sort_order      INT NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tournament_id, code)
);

CREATE TABLE category_rule_sets (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id            UUID NOT NULL UNIQUE REFERENCES tournament_categories (id) ON DELETE CASCADE,
    source_rule_set_id     UUID REFERENCES sport_rule_sets (id),
    best_of_games          INT NOT NULL DEFAULT 3,
    points_to_win          INT NOT NULL DEFAULT 21,
    cap_points             INT NOT NULL DEFAULT 30,
    win_by_two             BOOLEAN NOT NULL DEFAULT TRUE,
    seeded_slots           INT NOT NULL DEFAULT 4,
    walkover_grace_minutes INT NOT NULL DEFAULT 15,
    rules_json             TEXT NOT NULL,
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE tournament_staff (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id       UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    user_id             UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    staff_role          VARCHAR(48) NOT NULL,
    assigned_by_user_id UUID REFERENCES users (id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tournament_id, user_id, staff_role)
);

CREATE TABLE tournament_status_history (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id      UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    from_status        VARCHAR(48),
    to_status          VARCHAR(48) NOT NULL,
    changed_by_user_id UUID REFERENCES users (id),
    reason             TEXT,
    changed_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
