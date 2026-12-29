-- V028: Allow the same verified player_id to enter multiple eligible categories when Unique Identity
-- Rule is scoped to TOURNAMENT or ORGANIZATION, while still preventing duplicate identities across
-- different players or duplicate registrations within the same category.

DROP INDEX IF EXISTS uk_reg_identity_tournament;
DROP INDEX IF EXISTS uk_reg_identity_organization;

CREATE UNIQUE INDEX IF NOT EXISTS uk_reg_identity_tournament_category
    ON registration_identity_keys (tournament_id, category_id, identity_key_hash)
    WHERE scope_type = 'TOURNAMENT' AND category_id IS NOT NULL AND active_flag = TRUE;

CREATE UNIQUE INDEX IF NOT EXISTS uk_reg_identity_org_cat
    ON registration_identity_keys (organization_id, tournament_id, category_id, identity_key_hash)
    WHERE scope_type = 'ORGANIZATION' AND category_id IS NOT NULL AND active_flag = TRUE;
