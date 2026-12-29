-- V027: Synchronized player custom attributes, configurable unique player identification,
-- category participation limits, and rule audit history

ALTER TABLE players
    ADD COLUMN IF NOT EXISTS custom_attributes_json TEXT;

ALTER TABLE tournaments
    ADD COLUMN IF NOT EXISTS unique_identity_rule_json TEXT,
    ADD COLUMN IF NOT EXISTS category_limit_rule_json  TEXT;

-- Normalized concurrency-safe unique player identity locks for tournament registrations
CREATE TABLE IF NOT EXISTS registration_identity_keys (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id   UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id     UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    category_id       UUID REFERENCES tournament_categories (id) ON DELETE CASCADE,
    registration_id   UUID NOT NULL REFERENCES registrations (id) ON DELETE CASCADE,
    player_id         UUID NOT NULL REFERENCES players (id) ON DELETE CASCADE,
    scope_type        VARCHAR(24) NOT NULL,
    rule_mode         VARCHAR(24) NOT NULL,
    identity_key_hash VARCHAR(128) NOT NULL,
    identity_label    VARCHAR(160),
    active_flag       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_reg_identity_tournament
    ON registration_identity_keys (tournament_id, identity_key_hash)
    WHERE scope_type = 'TOURNAMENT' AND active_flag = TRUE;

CREATE UNIQUE INDEX IF NOT EXISTS uk_reg_identity_category
    ON registration_identity_keys (tournament_id, category_id, identity_key_hash)
    WHERE scope_type = 'CATEGORY' AND category_id IS NOT NULL AND active_flag = TRUE;

CREATE UNIQUE INDEX IF NOT EXISTS uk_reg_identity_organization
    ON registration_identity_keys (organization_id, identity_key_hash)
    WHERE scope_type = 'ORGANIZATION' AND active_flag = TRUE;

CREATE INDEX IF NOT EXISTS idx_reg_identity_reg_active
    ON registration_identity_keys (registration_id, active_flag);

-- Audit log for tournament registration & category rule changes
CREATE TABLE IF NOT EXISTS tournament_rule_audit_logs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id       UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    actor_user_id       UUID REFERENCES users (id) ON DELETE SET NULL,
    rule_domain         VARCHAR(48) NOT NULL,
    action              VARCHAR(32) NOT NULL,
    previous_value_json TEXT,
    new_value_json      TEXT,
    conflict_count      INT NOT NULL DEFAULT 0,
    resolution_policy   VARCHAR(32),
    reason              TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tourney_rule_audit_tourney
    ON tournament_rule_audit_logs (tournament_id, created_at DESC);
