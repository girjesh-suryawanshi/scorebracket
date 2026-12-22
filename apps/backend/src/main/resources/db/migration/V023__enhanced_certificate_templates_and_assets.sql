-- V023: Enhanced certificate templates (Winner, Runner-up, Participation presets, logos, player photo, layout & typography)
ALTER TABLE certificate_templates
    ADD COLUMN IF NOT EXISTS preset_key VARCHAR(64) NOT NULL DEFAULT 'PREMIUM_GOLD',
    ADD COLUMN IF NOT EXISTS orientation VARCHAR(16) NOT NULL DEFAULT 'LANDSCAPE',
    ADD COLUMN IF NOT EXISTS background_style VARCHAR(32) NOT NULL DEFAULT 'ROYAL_BORDER',
    ADD COLUMN IF NOT EXISTS font_family VARCHAR(32) NOT NULL DEFAULT 'HELVETICA',
    ADD COLUMN IF NOT EXISTS font_size_scale VARCHAR(16) NOT NULL DEFAULT 'MEDIUM',
    ADD COLUMN IF NOT EXISTS text_alignment VARCHAR(16) NOT NULL DEFAULT 'CENTER',
    ADD COLUMN IF NOT EXISTS include_player_photo BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS org_logo_asset_id UUID,
    ADD COLUMN IF NOT EXISTS tournament_logo_asset_id UUID,
    ADD COLUMN IF NOT EXISTS director_designation VARCHAR(120) NOT NULL DEFAULT 'Tournament Director',
    ADD COLUMN IF NOT EXISTS referee_designation VARCHAR(120) NOT NULL DEFAULT 'Chief Referee',
    ADD COLUMN IF NOT EXISTS layout_config_json TEXT;

ALTER TABLE certificates
    ADD COLUMN IF NOT EXISTS certificate_type VARCHAR(32) NOT NULL DEFAULT 'WINNER',
    ADD COLUMN IF NOT EXISTS player_photo_asset_id UUID;
