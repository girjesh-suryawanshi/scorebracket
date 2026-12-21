-- V013: Venues, courts, availability windows, maintenance blocks, match schedules with GiST exclusion, umpires, and schedule publications
CREATE TABLE venues (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    name            VARCHAR(180) NOT NULL,
    city            VARCHAR(100) NOT NULL,
    address_line    VARCHAR(255),
    country         VARCHAR(80) NOT NULL DEFAULT 'India',
    timezone        VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    facilities_json TEXT,
    is_primary      BOOLEAN NOT NULL DEFAULT FALSE,
    status          VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, name)
);

CREATE INDEX idx_venues_org ON venues (organization_id);

CREATE TABLE courts (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    venue_id        UUID NOT NULL REFERENCES venues (id) ON DELETE CASCADE,
    name            VARCHAR(120) NOT NULL,
    court_number    INT NOT NULL DEFAULT 1,
    hall_name       VARCHAR(120),
    court_type      VARCHAR(32) NOT NULL DEFAULT 'STANDARD',
    status          VARCHAR(32) NOT NULL DEFAULT 'AVAILABLE',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (venue_id, name)
);

CREATE INDEX idx_courts_venue ON courts (venue_id);

CREATE TABLE court_availability (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    court_id       UUID NOT NULL REFERENCES courts (id) ON DELETE CASCADE,
    available_date DATE NOT NULL,
    start_time     TIME NOT NULL,
    end_time       TIME NOT NULL,
    notes          VARCHAR(200),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (end_time > start_time),
    UNIQUE (court_id, available_date, start_time)
);

CREATE TABLE court_blocks (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    court_id        UUID NOT NULL REFERENCES courts (id) ON DELETE CASCADE,
    tournament_id   UUID REFERENCES tournaments (id) ON DELETE CASCADE,
    title           VARCHAR(160) NOT NULL,
    block_type      VARCHAR(32) NOT NULL DEFAULT 'BREAK',
    block_start     TIMESTAMPTZ NOT NULL,
    block_end       TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (block_end > block_start)
);

CREATE INDEX idx_court_blocks_court ON court_blocks (court_id, block_start, block_end);

CREATE TABLE match_schedules (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id    UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id      UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    match_id           UUID NOT NULL UNIQUE REFERENCES matches (id) ON DELETE CASCADE,
    venue_id           UUID NOT NULL REFERENCES venues (id) ON DELETE CASCADE,
    court_id           UUID NOT NULL REFERENCES courts (id) ON DELETE CASCADE,
    scheduled_start    TIMESTAMPTZ NOT NULL,
    scheduled_end      TIMESTAMPTZ NOT NULL,
    schedule_version   INT NOT NULL DEFAULT 1,
    status             VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    published_at       TIMESTAMPTZ,
    created_by_user_id UUID REFERENCES users (id),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (scheduled_end > scheduled_start),
    CONSTRAINT ex_court_time_no_overlap EXCLUDE USING gist (
        court_id WITH =,
        tstzrange(scheduled_start, scheduled_end, '[)') WITH &&
    ) WHERE (status <> 'CANCELLED')
);

CREATE INDEX idx_match_schedules_tourney ON match_schedules (tournament_id, scheduled_start);

CREATE TABLE umpire_assignments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id   UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    match_id        UUID NOT NULL UNIQUE REFERENCES matches (id) ON DELETE CASCADE,
    user_id         UUID REFERENCES users (id) ON DELETE SET NULL,
    umpire_name     VARCHAR(140) NOT NULL,
    assigned_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE schedule_publications (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id      UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id        UUID NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
    version_number       INT NOT NULL,
    scheduled_count      INT NOT NULL DEFAULT 0,
    published_by_user_id UUID REFERENCES users (id),
    published_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tournament_id, version_number)
);
