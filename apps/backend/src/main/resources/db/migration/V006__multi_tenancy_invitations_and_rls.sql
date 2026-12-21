-- V006: Invitations table and PostgreSQL RLS evaluation baseline
CREATE TABLE invitations (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id    UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    email              VARCHAR(180) NOT NULL,
    role_id            UUID NOT NULL REFERENCES roles (id),
    invited_by_user_id UUID NOT NULL REFERENCES users (id),
    token_hash         VARCHAR(128) NOT NULL UNIQUE,
    expires_at         TIMESTAMPTZ NOT NULL,
    accepted_at        TIMESTAMPTZ,
    revoked_at         TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_invitations_org_email ON invitations (organization_id, LOWER(email));

-- Create non-superuser role for strict RLS verification (non-BYPASSRLS)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'tournamentos_tenant_reader') THEN
        CREATE ROLE tournamentos_tenant_reader NOLOGIN NOBYPASSRLS;
    END IF;
END $$;

GRANT USAGE ON SCHEMA public TO tournamentos_tenant_reader;
GRANT SELECT ON invitations, file_assets, audit_logs TO tournamentos_tenant_reader;

ALTER TABLE invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitations FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_invitations ON invitations
    USING (
        current_setting('app.current_org_id', true) IS NULL
        OR current_setting('app.current_org_id', true) = ''
        OR organization_id::text = current_setting('app.current_org_id', true)
    );

-- Strict non-bypass policy for tenant reader verification role
DROP POLICY tenant_isolation_invitations ON invitations;
CREATE POLICY tenant_isolation_invitations_app ON invitations
    TO PUBLIC
    USING (
        (CURRENT_USER <> 'tournamentos_tenant_reader' AND (current_setting('app.current_org_id', true) IS NULL OR current_setting('app.current_org_id', true) = ''))
        OR organization_id::text = current_setting('app.current_org_id', true)
    );
