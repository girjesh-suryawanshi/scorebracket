-- V010: Players, profiles, teams, registrations, participants, eligibility, waitlist, guardian consent, and check-ins
CREATE TABLE players (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    player_code         VARCHAR(32) NOT NULL,
    full_name           VARCHAR(140) NOT NULL,
    email               VARCHAR(180),
    phone               VARCHAR(32),
    gender              VARCHAR(24) NOT NULL DEFAULT 'MALE',
    date_of_birth       DATE,
    club_name           VARCHAR(160),
    city                VARCHAR(100),
    country             VARCHAR(80) NOT NULL DEFAULT 'India',
    verification_status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    is_minor            BOOLEAN NOT NULL DEFAULT FALSE,
    guardian_name       VARCHAR(140),
    guardian_phone      VARCHAR(32),
    guardian_email      VARCHAR(180),
    status              VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, player_code)
);

CREATE INDEX idx_players_org_name ON players (organization_id, LOWER(full_name));

CREATE TABLE player_profiles (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id               UUID NOT NULL UNIQUE REFERENCES players (id) ON DELETE CASCADE,
    playing_hand            VARCHAR(16) NOT NULL DEFAULT 'RIGHT',
    bai_id                  VARCHAR(64),
    bwf_id                  VARCHAR(64),
    ranking_points          INT NOT NULL DEFAULT 0,
    emergency_contact_name  VARCHAR(140),
    emergency_contact_phone VARCHAR(32),
    notes                   TEXT,
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE teams (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id    UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id      UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    category_id        UUID NOT NULL REFERENCES tournament_categories (id) ON DELETE CASCADE,
    display_name       VARCHAR(200) NOT NULL,
    partnership_status VARCHAR(32) NOT NULL DEFAULT 'PENDING_PARTNER',
    invite_token       VARCHAR(128),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE team_members (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    team_id      UUID NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    player_id    UUID NOT NULL REFERENCES players (id) ON DELETE CASCADE,
    role         VARCHAR(32) NOT NULL,
    confirmed_at TIMESTAMPTZ,
    UNIQUE (team_id, player_id)
);

CREATE TABLE registrations (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id        UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id          UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    category_id            UUID NOT NULL REFERENCES tournament_categories (id) ON DELETE CASCADE,
    team_id                UUID REFERENCES teams (id) ON DELETE SET NULL,
    registration_code      VARCHAR(48) NOT NULL UNIQUE,
    entry_type             VARCHAR(16) NOT NULL,
    status                 VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    payment_status         VARCHAR(32) NOT NULL DEFAULT 'UNPAID',
    seed_number            INT,
    reservation_expires_at TIMESTAMPTZ,
    approved_by_user_id    UUID REFERENCES users (id),
    approved_at            TIMESTAMPTZ,
    withdrawn_at           TIMESTAMPTZ,
    created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_registrations_cat_status ON registrations (category_id, status);

CREATE TABLE registration_participants (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    registration_id UUID NOT NULL REFERENCES registrations (id) ON DELETE CASCADE,
    category_id     UUID NOT NULL REFERENCES tournament_categories (id) ON DELETE CASCADE,
    player_id       UUID NOT NULL REFERENCES players (id) ON DELETE CASCADE,
    active_flag     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uk_active_category_participant
    ON registration_participants (category_id, player_id)
    WHERE active_flag = TRUE;

CREATE TABLE eligibility_records (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    registration_id  UUID NOT NULL REFERENCES registrations (id) ON DELETE CASCADE,
    player_id        UUID NOT NULL REFERENCES players (id) ON DELETE CASCADE,
    age_verified     BOOLEAN NOT NULL DEFAULT FALSE,
    gender_verified  BOOLEAN NOT NULL DEFAULT FALSE,
    review_status    VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    reviewer_user_id UUID REFERENCES users (id),
    notes            TEXT,
    reviewed_at      TIMESTAMPTZ
);

CREATE TABLE waitlist_entries (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id     UUID NOT NULL REFERENCES tournament_categories (id) ON DELETE CASCADE,
    registration_id UUID NOT NULL UNIQUE REFERENCES registrations (id) ON DELETE CASCADE,
    position_seq    BIGINT NOT NULL,
    promoted_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE consent_records (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    player_id       UUID NOT NULL REFERENCES players (id) ON DELETE CASCADE,
    guardian_name   VARCHAR(140) NOT NULL,
    guardian_phone  VARCHAR(32),
    guardian_email  VARCHAR(180),
    consent_type    VARCHAR(48) NOT NULL DEFAULT 'MINOR_GUARDIAN',
    accepted        BOOLEAN NOT NULL DEFAULT TRUE,
    ip_address      VARCHAR(64),
    recorded_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE check_in_records (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    registration_id     UUID NOT NULL UNIQUE REFERENCES registrations (id) ON DELETE CASCADE,
    checked_in_by_user_id UUID REFERENCES users (id),
    checked_in_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    notes               VARCHAR(255)
);
