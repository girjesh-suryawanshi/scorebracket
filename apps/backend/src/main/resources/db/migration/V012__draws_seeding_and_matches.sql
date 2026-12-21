-- V012: Competition stages, groups, seedings, versioned draws, matches, match participants, and dependencies
CREATE TABLE competition_stages (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    category_id   UUID NOT NULL REFERENCES tournament_categories (id) ON DELETE CASCADE,
    stage_type    VARCHAR(32) NOT NULL,
    name          VARCHAR(100) NOT NULL,
    stage_order   INT NOT NULL DEFAULT 1,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE competition_groups (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stage_id      UUID NOT NULL REFERENCES competition_stages (id) ON DELETE CASCADE,
    category_id   UUID NOT NULL REFERENCES tournament_categories (id) ON DELETE CASCADE,
    group_code    VARCHAR(16) NOT NULL,
    name          VARCHAR(64) NOT NULL,
    advancing_top INT NOT NULL DEFAULT 2,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (stage_id, group_code)
);

CREATE TABLE group_memberships (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id        UUID NOT NULL REFERENCES competition_groups (id) ON DELETE CASCADE,
    registration_id UUID NOT NULL REFERENCES registrations (id) ON DELETE CASCADE,
    position_order  INT NOT NULL,
    UNIQUE (group_id, registration_id)
);

CREATE TABLE seedings (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id     UUID NOT NULL REFERENCES tournament_categories (id) ON DELETE CASCADE,
    registration_id UUID NOT NULL REFERENCES registrations (id) ON DELETE CASCADE,
    seed_number     INT NOT NULL CHECK (seed_number >= 1),
    ranking_points  INT NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (category_id, registration_id),
    UNIQUE (category_id, seed_number)
);

CREATE TABLE draws (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id    UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id      UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    category_id        UUID NOT NULL UNIQUE REFERENCES tournament_categories (id) ON DELETE CASCADE,
    format             VARCHAR(48) NOT NULL,
    bracket_size       INT NOT NULL,
    status             VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    current_version_id UUID,
    published_at       TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE draw_versions (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    draw_id           UUID NOT NULL REFERENCES draws (id) ON DELETE CASCADE,
    version_number    INT NOT NULL,
    algorithm_version VARCHAR(48) NOT NULL,
    inputs_hash       VARCHAR(64) NOT NULL,
    random_seed       BIGINT NOT NULL,
    validation_passed BOOLEAN NOT NULL DEFAULT TRUE,
    created_by_user_id UUID REFERENCES users (id),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (draw_id, version_number)
);

CREATE TABLE matches (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id   UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id     UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    category_id       UUID NOT NULL REFERENCES tournament_categories (id) ON DELETE CASCADE,
    draw_version_id   UUID NOT NULL REFERENCES draw_versions (id) ON DELETE CASCADE,
    stage_id          UUID REFERENCES competition_stages (id) ON DELETE SET NULL,
    group_id          UUID REFERENCES competition_groups (id) ON DELETE SET NULL,
    match_code        VARCHAR(48) NOT NULL,
    round_number      INT NOT NULL,
    round_name        VARCHAR(64) NOT NULL,
    match_order       INT NOT NULL,
    status            VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    winner_slot       INT,
    winner_registration_id UUID REFERENCES registrations (id),
    score_summary     VARCHAR(120),
    is_bye            BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at      TIMESTAMPTZ,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_matches_cat_round ON matches (category_id, round_number, match_order);

CREATE TABLE match_participants (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id        UUID NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
    slot_number     INT NOT NULL CHECK (slot_number IN (1, 2)),
    registration_id UUID REFERENCES registrations (id) ON DELETE SET NULL,
    display_name    VARCHAR(200) NOT NULL,
    seed_number     INT,
    is_bye          BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (match_id, slot_number)
);

CREATE TABLE match_dependencies (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_match_id  UUID NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
    target_match_id  UUID NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
    target_slot      INT NOT NULL CHECK (target_slot IN (1, 2)),
    outcome_type     VARCHAR(32) NOT NULL DEFAULT 'WINNER',
    propagated_at    TIMESTAMPTZ,
    UNIQUE (source_match_id, outcome_type),
    UNIQUE (target_match_id, target_slot)
);
