-- Phase 1 Enhancement: Optional custom team name on doubles/mixed-doubles teams
ALTER TABLE teams ADD COLUMN IF NOT EXISTS custom_team_name VARCHAR(160);
