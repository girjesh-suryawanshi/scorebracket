-- V005: Identity, Organizations, Memberships, RBAC Roles/Permissions, Sessions, Verification Tokens, File Assets, and Audit Logs
CREATE TABLE users (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email              VARCHAR(180) NOT NULL,
    password_hash      VARCHAR(255) NOT NULL,
    full_name          VARCHAR(120) NOT NULL,
    phone              VARCHAR(32),
    email_verified_at  TIMESTAMPTZ,
    is_platform_admin  BOOLEAN NOT NULL DEFAULT FALSE,
    status             VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uk_users_email_ci ON users (LOWER(email));

CREATE TABLE file_assets (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id   UUID,
    owner_type        VARCHAR(64) NOT NULL,
    owner_id          UUID NOT NULL,
    storage_key       VARCHAR(512) NOT NULL UNIQUE,
    original_filename VARCHAR(255) NOT NULL,
    mime_type         VARCHAR(128) NOT NULL,
    byte_size         BIGINT NOT NULL CHECK (byte_size > 0),
    sha256            VARCHAR(64) NOT NULL,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE organizations (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name                    VARCHAR(160) NOT NULL,
    slug                    VARCHAR(180) NOT NULL UNIQUE,
    org_type                VARCHAR(64) NOT NULL DEFAULT 'CLUB',
    country                 VARCHAR(80) NOT NULL DEFAULT 'India',
    timezone                VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    contact_email           VARCHAR(180),
    contact_phone           VARCHAR(32),
    logo_asset_id           UUID REFERENCES file_assets (id),
    onboarding_completed_at TIMESTAMPTZ,
    status                  VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE roles (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES organizations (id),
    code            VARCHAR(64) NOT NULL,
    name            VARCHAR(100) NOT NULL,
    scope           VARCHAR(32) NOT NULL,
    is_system       BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uk_roles_system_code ON roles (code) WHERE organization_id IS NULL;

CREATE TABLE permissions (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code        VARCHAR(100) NOT NULL UNIQUE,
    module      VARCHAR(64) NOT NULL,
    description VARCHAR(255) NOT NULL
);

CREATE TABLE role_permissions (
    role_id       UUID NOT NULL REFERENCES roles (id) ON DELETE CASCADE,
    permission_id UUID NOT NULL REFERENCES permissions (id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE organization_memberships (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    user_id         UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    role_id         UUID NOT NULL REFERENCES roles (id),
    status          VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, user_id)
);

CREATE TABLE sessions (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    active_organization_id UUID REFERENCES organizations (id),
    token_hash             VARCHAR(128) NOT NULL UNIQUE,
    ip_address             VARCHAR(64),
    user_agent             VARCHAR(512),
    expires_at             TIMESTAMPTZ NOT NULL,
    revoked_at             TIMESTAMPTZ,
    created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_sessions_user_id ON sessions (user_id);

CREATE TABLE verification_tokens (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    purpose    VARCHAR(32) NOT NULL,
    token_hash VARCHAR(128) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_verification_tokens_user_purpose ON verification_tokens (user_id, purpose);

CREATE TABLE audit_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID,
    actor_user_id   UUID,
    action          VARCHAR(100) NOT NULL,
    resource_type   VARCHAR(64) NOT NULL,
    resource_id     VARCHAR(128),
    correlation_id  VARCHAR(64),
    metadata_json   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_logs_org_created ON audit_logs (organization_id, created_at DESC);

-- Seed system roles & baseline permissions
INSERT INTO roles (code, name, scope, is_system) VALUES
    ('PLATFORM_SUPER_ADMIN', 'Platform Super Admin', 'PLATFORM', TRUE),
    ('ORG_OWNER', 'Organization Owner', 'ORG', TRUE),
    ('ORG_ADMIN', 'Organization Admin', 'ORG', TRUE),
    ('TOURNAMENT_DIRECTOR', 'Tournament Director', 'TOURNAMENT', TRUE),
    ('REGISTRATION_MANAGER', 'Registration Manager', 'TOURNAMENT', TRUE),
    ('FINANCE_MANAGER', 'Finance Manager', 'ORG', TRUE),
    ('UMPIRE', 'Umpire / Scorekeeper', 'TOURNAMENT', TRUE),
    ('PLAYER', 'Player', 'SELF', TRUE);

INSERT INTO permissions (code, module, description) VALUES
    ('org.settings.manage', 'organizations', 'Manage organization profile, branding, and settings'),
    ('org.members.manage', 'memberships', 'Invite and manage organization members and roles'),
    ('org.billing.manage', 'subscriptions', 'Manage organization subscription and billing'),
    ('tournament.create', 'tournaments', 'Create new tournaments'),
    ('tournament.manage', 'tournaments', 'Configure and publish tournaments'),
    ('registration.manage', 'registrations', 'Manage player entries, eligibility, and check-in'),
    ('draw.manage', 'draws', 'Generate and publish draws'),
    ('schedule.manage', 'scheduling', 'Manage venues, courts, and match schedules'),
    ('scoring.command', 'scoring', 'Score assigned matches'),
    ('finance.manage', 'payments', 'View payments, process refunds, and reconcile');

-- Grant all org/tournament permissions to ORG_OWNER and ORG_ADMIN (except billing for ORG_ADMIN)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p WHERE r.code = 'ORG_OWNER';

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'ORG_ADMIN' AND p.code <> 'org.billing.manage';

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'TOURNAMENT_DIRECTOR'
  AND p.code IN ('tournament.manage', 'registration.manage', 'draw.manage', 'schedule.manage', 'scoring.command');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'REGISTRATION_MANAGER' AND p.code = 'registration.manage';

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'FINANCE_MANAGER' AND p.code = 'finance.manage';

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'UMPIRE' AND p.code = 'scoring.command';
