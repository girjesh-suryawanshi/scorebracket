-- V017: Async report generation jobs and bilingual notification templates
CREATE TABLE report_jobs (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id    UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    tournament_id      UUID REFERENCES tournaments (id) ON DELETE CASCADE,
    report_type        VARCHAR(48) NOT NULL,
    format             VARCHAR(16) NOT NULL,
    status             VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    file_name          VARCHAR(200) NOT NULL,
    content_type       VARCHAR(120) NOT NULL,
    row_count          INT NOT NULL DEFAULT 0,
    summary_json       TEXT,
    output_bytes       BYTEA,
    error_message      TEXT,
    created_by_user_id UUID REFERENCES users (id),
    completed_at       TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_report_jobs_org ON report_jobs (organization_id, created_at DESC);

CREATE TABLE notification_templates (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code         VARCHAR(64) NOT NULL,
    locale       VARCHAR(16) NOT NULL DEFAULT 'en-IN',
    channel      VARCHAR(24) NOT NULL DEFAULT 'IN_APP',
    subject      VARCHAR(200) NOT NULL,
    body_template TEXT NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (code, locale)
);

INSERT INTO notification_templates (code, locale, channel, subject, body_template)
VALUES
    ('MATCH_CALLED', 'en-IN', 'IN_APP', 'Match {{matchCode}} Called to {{courtName}}',
     'Players {{players}} please report immediately to {{courtName}}.'),
    ('MATCH_CALLED', 'hi-IN', 'IN_APP', 'मैच {{matchCode}} कोर्ट {{courtName}} पर बुलाया गया',
     'खिलाड़ी {{players}} कृपया तुरंत {{courtName}} पर रिपोर्ट करें।'),
    ('REPORT_READY', 'en-IN', 'IN_APP', 'Report {{reportType}} Ready',
     'Your requested {{format}} report is ready for download.'),
    ('REPORT_READY', 'hi-IN', 'IN_APP', 'रिपोर्ट {{reportType}} तैयार है',
     'आपकी {{format}} रिपोर्ट डाउनलोड के लिए तैयार है।')
ON CONFLICT (code, locale) DO NOTHING;
