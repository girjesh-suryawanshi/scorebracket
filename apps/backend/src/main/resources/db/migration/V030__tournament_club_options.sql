-- Organization-configured Club / Organization / Unit / Region dropdown options for public registration & draw separation
ALTER TABLE tournaments
    ADD COLUMN IF NOT EXISTS club_options_json TEXT;
