-- V029: Optional QR check-in toggle, custom draw separation attribute mapping,
-- and performance indexes for bulk registration actions & active duplicate guards

ALTER TABLE tournaments
    ADD COLUMN IF NOT EXISTS check_in_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS separation_config_json TEXT;

CREATE INDEX IF NOT EXISTS idx_tournament_categories_active_dup
    ON tournament_categories (tournament_id, status, discipline, match_format, gender, age_group);

CREATE INDEX IF NOT EXISTS idx_registrations_tournament_status
    ON registrations (tournament_id, status, category_id);
