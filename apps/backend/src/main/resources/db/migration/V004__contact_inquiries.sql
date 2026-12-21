-- V004: Public website contact inquiries
CREATE TABLE contact_inquiries (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name         VARCHAR(120) NOT NULL,
    email             VARCHAR(180) NOT NULL,
    organization_name VARCHAR(160),
    phone             VARCHAR(32),
    subject           VARCHAR(160) NOT NULL,
    message           TEXT NOT NULL,
    ip_address        VARCHAR(64),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_contact_inquiries_created_at ON contact_inquiries (created_at DESC);
