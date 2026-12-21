-- V001: Baseline PostgreSQL extensions required for UUIDs and scheduling overlap exclusion
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;
