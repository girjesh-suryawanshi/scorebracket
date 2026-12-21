-- V020: Dynamic tournament categories/fields, dynamic registration form builder, submissions, and tokenized public access links
ALTER TABLE tournaments
    ADD COLUMN IF NOT EXISTS custom_fields_json TEXT,
    ADD COLUMN IF NOT EXISTS duplicate_rule     VARCHAR(32) NOT NULL DEFAULT 'PLAYER_CATEGORY';

ALTER TABLE tournament_categories
    ADD COLUMN IF NOT EXISTS subcategory            VARCHAR(80),
    ADD COLUMN IF NOT EXISTS eligibility_rules_json TEXT,
    ADD COLUMN IF NOT EXISTS custom_fields_json     TEXT;

CREATE TABLE IF NOT EXISTS registration_form_fields (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id   UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    category_id     UUID REFERENCES tournament_categories (id) ON DELETE CASCADE,
    field_key       VARCHAR(64) NOT NULL,
    label           VARCHAR(140) NOT NULL,
    field_type      VARCHAR(24) NOT NULL,
    placeholder     VARCHAR(180),
    help_text       VARCHAR(255),
    is_required     BOOLEAN NOT NULL DEFAULT FALSE,
    options_json    TEXT,
    validation_json TEXT,
    sort_order      INT NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_reg_form_field_key
    ON registration_form_fields (tournament_id, COALESCE(category_id, '00000000-0000-0000-0000-000000000000'::uuid), LOWER(field_key));

CREATE INDEX IF NOT EXISTS idx_reg_form_fields_tourney_order
    ON registration_form_fields (tournament_id, sort_order ASC, created_at ASC);

CREATE TABLE IF NOT EXISTS registration_custom_values (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id   UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    registration_id UUID NOT NULL REFERENCES registrations (id) ON DELETE CASCADE,
    player_id       UUID REFERENCES players (id) ON DELETE SET NULL,
    field_id        UUID REFERENCES registration_form_fields (id) ON DELETE SET NULL,
    field_key       VARCHAR(64) NOT NULL,
    field_label     VARCHAR(140) NOT NULL,
    value_text      TEXT,
    file_asset_id   UUID REFERENCES file_assets (id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reg_custom_values_reg
    ON registration_custom_values (registration_id);

CREATE INDEX IF NOT EXISTS idx_reg_custom_values_tourney_key
    ON registration_custom_values (tournament_id, LOWER(field_key));

CREATE TABLE IF NOT EXISTS public_access_links (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id    UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id      UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    link_type          VARCHAR(24) NOT NULL,
    token              VARCHAR(96) NOT NULL UNIQUE,
    is_active          BOOLEAN NOT NULL DEFAULT TRUE,
    starts_at          TIMESTAMPTZ,
    expires_at         TIMESTAMPTZ,
    closes_at          TIMESTAMPTZ,
    access_count       BIGINT NOT NULL DEFAULT 0,
    revoked_at         TIMESTAMPTZ,
    created_by_user_id UUID REFERENCES users (id),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_public_access_links_active
    ON public_access_links (tournament_id, link_type)
    WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_public_access_links_token
    ON public_access_links (token)
    WHERE revoked_at IS NULL;
