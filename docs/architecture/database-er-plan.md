# TournamentOS — PostgreSQL Database & ER Plan

**Database:** PostgreSQL 16 (Flyway-managed incremental migrations only; `spring.jpa.hibernate.ddl-auto=validate`)  
**Conventions:** `UUID` PKs (`gen_random_uuid()` / UUIDv7), `TIMESTAMPTZ` UTC timestamps, integer minor units (`BIGINT amount_paise`) or `NUMERIC(12,2)` for money (never floats), `@Version` optimistic locking (`version BIGINT`), explicit FKs, `CHECK` constraints, and tenant `organization_id` indexes.

## 1. Domain Entity Inventory (All 63 Spec Entities Mapped)

### Group A: Identity, Multi-Tenancy & Audit (Phase 04–05)
| Table | Key Columns & Constraints | Notes |
|---|---|---|
| `users` | `id`, `email` (CI unique), `password_hash`, `full_name`, `phone`, `email_verified_at`, `is_platform_admin`, `status` | Global user identity |
| `organizations` | `id`, `name`, `slug` (unique), `org_type`, `country`, `timezone`, `logo_asset_id`, `status` | Tenant root |
| `organization_memberships` | `id`, `organization_id` FK, `user_id` FK, `role_id` FK, `status`, UNIQUE(`organization_id`, `user_id`) | Active org membership |
| `roles` | `id`, `organization_id` NULLABLE FK, `code`, `name`, `scope` (`PLATFORM`/`ORG`/`TOURNAMENT`), `is_system` | System & org roles |
| `permissions` | `id`, `code` (unique, e.g., `tournament.publish`), `module`, `description` | Granular permission catalog |
| `role_permissions` | `role_id` FK, `permission_id` FK, PK(`role_id`, `permission_id`) | RBAC mapping |
| `invitations` | `id`, `organization_id` FK, `email`, `role_id` FK, `token_hash` (unique), `expires_at`, `accepted_at` | Single-use expiring invites |
| `sessions` | `id`, `user_id` FK, `active_organization_id` FK, `token_hash` (unique), `ip_address`, `user_agent`, `expires_at`, `revoked_at` | Server-backed HttpOnly sessions |
| `verification_tokens` | `id`, `user_id` FK, `purpose` (`EMAIL_VERIFY`/`PASSWORD_RESET`), `token_hash` (unique), `expires_at`, `used_at` | Single-use expiring tokens |
| `file_assets` | `id`, `organization_id` NULLABLE FK, `owner_type`, `owner_id`, `storage_key` (unique), `mime_type`, `byte_size`, `sha256` | S3/MinIO metadata |
| `audit_logs` | `id`, `organization_id` NULLABLE FK, `actor_user_id`, `action`, `resource_type`, `resource_id`, `correlation_id`, `metadata_json`, `created_at` | Append-only audit trail |
| `outbox_events` | `id`, `organization_id` NULLABLE FK, `aggregate_type`, `aggregate_id`, `event_type`, `payload_json`, `status`, `retry_count`, `available_at` | Transactional outbox |

### Group B: SaaS Subscriptions & Entitlements (Phase 06)
| Table | Key Columns & Constraints | Notes |
|---|---|---|
| `subscription_plans` | `id`, `code` (unique), `name`, `billing_cycle`, `price_minor`, `currency`, `is_active`, `is_public` | DB-driven pricing (no hardcoded plans) |
| `plan_entitlements` | `id`, `plan_id` FK, `entitlement_key`, `value_limit` / `is_enabled`, UNIQUE(`plan_id`, `entitlement_key`) | Quota & feature gates |
| `subscriptions` | `id`, `organization_id` FK, `plan_id` FK, `status` (`TRIAL`/`ACTIVE`/`GRACE`/`EXPIRED`/`CANCELLED`), `current_period_start`, `current_period_end`, `grace_ends_at`, `version` | Active org subscription |
| `subscription_usage` | `id`, `organization_id` FK, `subscription_id` FK, `metric_key`, `current_value`, `period_start`, UNIQUE(`subscription_id`, `metric_key`, `period_start`) | Transactional quota counters |
| `subscription_invoices` | `id`, `organization_id` FK, `subscription_id` FK, `invoice_number` (unique), `amount_minor`, `currency`, `status`, `issued_at`, `paid_at` | SaaS revenue domain only |

### Group C: Sports, Tournaments, Venues & Courts (Phases 08, 12)
| Table | Key Columns & Constraints | Notes |
|---|---|---|
| `sports` | `id`, `code` (unique, `BADMINTON`), `name`, `is_enabled` | Sport registry |
| `sport_rule_sets` | `id`, `sport_id` FK, `code`, `version`, `rules_json`, `is_official_verified`, `is_default` | Immutable versioned presets |
| `tournaments` | `id`, `organization_id` FK, `sport_id` FK, `name`, `slug`, `level`, `status`, `visibility`, `start_date`, `end_date`, `timezone`, `banner_asset_id`, `logo_asset_id`, `version`, UNIQUE(`organization_id`, `slug`) (or global public slug) | Note: Public `/t/:slug` requires global unique `public_slug` |
| `tournament_categories` | `id`, `organization_id` FK, `tournament_id` FK, `name`, `participant_type` (`SINGLES`/`DOUBLES`/`MIXED_DOUBLES`), `gender_rule`, `age_group`, `max_entries`, `entry_fee_minor`, `currency`, `status`, `version` | Category config & capacity |
| `category_rule_sets` | `id`, `organization_id` FK, `category_id` FK, `sport_rule_set_id` FK, `snapshot_rules_json`, `locked_at` | Frozen rules once matches start |
| `tournament_staff` | `id`, `organization_id` FK, `tournament_id` FK, `user_id` FK, `role_id` FK, UNIQUE(`tournament_id`, `user_id`, `role_id`) | Tournament-scoped delegation |
| `tournament_status_history` | `id`, `organization_id` FK, `tournament_id` FK, `from_status`, `to_status`, `changed_by`, `reason`, `created_at` | Lifecycle audit |
| `venues` | `id`, `organization_id` FK, `tournament_id` NULLABLE FK, `name`, `address`, `city`, `timezone` | Physical venue |
| `courts` | `id`, `organization_id` FK, `venue_id` FK, `name`, `court_number`, `status`, UNIQUE(`venue_id`, `name`) | Playable courts |
| `court_availability` | `id`, `organization_id` FK, `court_id` FK, `date`, `open_time`, `close_time` | Daily operating hours |
| `court_blocks` | `id`, `organization_id` FK, `court_id` FK, `starts_at`, `ends_at`, `reason`, CHECK(`ends_at > starts_at`) | Maintenance/breaks |

### Group D: Players, Teams & Registrations (Phase 09)
| Table | Key Columns & Constraints | Notes |
|---|---|---|
| `players` | `id`, `organization_id` FK, `user_id` NULLABLE FK, `full_name`, `gender`, `dob`, `email`, `phone`, `club_name` | Tenant-scoped player record |
| `player_profiles` | `id`, `organization_id` FK, `player_id` FK (unique), `association_id`, `ranking_points`, `emergency_contact_json` | Extended athlete metadata |
| `teams` | `id`, `organization_id` FK, `tournament_id` FK, `category_id` FK, `team_name`, `status` | Doubles/mixed pair entity |
| `team_members` | `id`, `organization_id` FK, `team_id` FK, `player_id` FK, `invite_status`, UNIQUE(`team_id`, `player_id`) | Partner confirmation state |
| `registrations` | `id`, `organization_id` FK, `tournament_id` FK, `category_id` FK, `participant_kind`, `registration_status`, `eligibility_status`, `payment_status`, `reservation_expires_at`, `version` | Decoupled status axes |
| `registration_participants` | `id`, `organization_id` FK, `registration_id` FK, `player_id` FK, `team_id` NULLABLE FK, UNIQUE(`category_id`, `player_id`) partial active check | Prevents duplicate active entries |
| `eligibility_records` | `id`, `organization_id` FK, `registration_id` FK, `status`, `reviewed_by`, `notes`, `reviewed_at` | Age/gender/ID checks |
| `waitlist_entries` | `id`, `organization_id` FK, `category_id` FK, `registration_id` FK, `position`, `promoted_at` | FIFO promotion queue |
| `consent_records` | `id`, `organization_id` FK, `player_id` FK, `tournament_id` FK, `consent_type` (`MINOR_GUARDIAN`/`TERMS`), `guardian_name`, `guardian_contact`, `accepted_at`, `ip_address` | DPDP / minor safety |
| `check_in_records` | `id`, `organization_id` FK, `registration_id` FK, `checked_in_by`, `checked_in_at`, `method` | Pre-match attendance |

### Group E: Draws, Scheduling, Scoring & Results (Phases 11–15)
| Table | Key Columns & Constraints | Notes |
|---|---|---|
| `competition_stages` | `id`, `organization_id` FK, `category_id` FK, `stage_type` (`GROUP`/`KNOCKOUT`), `stage_order` | Single or multi-stage |
| `competition_groups` | `id`, `organization_id` FK, `stage_id` FK, `name`, `qualifiers_count` | Round-robin/group pools |
| `group_memberships` | `id`, `organization_id` FK, `group_id` FK, `registration_id` FK, `seed_rank` | Pool entrants |
| `seedings` | `id`, `organization_id` FK, `category_id` FK, `registration_id` FK, `seed_number`, UNIQUE(`category_id`, `seed_number`) | Explicit seed rankings |
| `draws` | `id`, `organization_id` FK, `category_id` FK, `active_version_id`, `status` (`DRAFT`/`VALIDATED`/`PUBLISHED`), `version` | Category draw header |
| `draw_versions` | `id`, `organization_id` FK, `draw_id` FK, `version_number`, `algorithm_version`, `random_seed`, `inputs_hash`, `snapshot_json`, `published_at` | Reproducible snapshot |
| `matches` | `id`, `organization_id` FK, `tournament_id` FK, `category_id` FK, `draw_version_id` FK, `stage_id` FK, `round_number`, `match_number`, `status`, `current_game`, `winner_slot`, `version` | Authoritative match header |
| `match_participants` | `id`, `organization_id` FK, `match_id` FK, `slot` (`1`/`2`), `registration_id` NULLABLE FK, `is_bye`, UNIQUE(`match_id`, `slot`) | Supports TBD & BYE |
| `match_dependencies` | `id`, `organization_id` FK, `source_match_id` FK, `target_match_id` FK, `target_slot`, `outcome_type` (`WINNER`/`LOSER`) | Progression DAG |
| `match_schedules` | `id`, `organization_id` FK, `match_id` FK (unique active), `court_id` FK, `scheduled_start`, `scheduled_end`, `is_published`, `version` | PostgreSQL `EXCLUDE USING gist` prevents court overlap |
| `umpire_assignments` | `id`, `organization_id` FK, `match_id` FK, `user_id` FK, `role`, `assigned_at` | Assigned official |
| `scoring_sessions` | `id`, `organization_id` FK, `match_id` FK, `umpire_user_id` FK, `status` (`ACTIVE`/`RELEASED`/`CLOSED`), `started_at`, `version` | Single active writer lock |
| `scoring_events` | `id`, `organization_id` FK, `match_id` FK, `scoring_session_id` FK, `client_event_id` (unique per match), `sequence_num`, `action_type`, `payload_json`, `created_at` | Append-only audit log |
| `match_games` | `id`, `organization_id` FK, `match_id` FK, `game_number`, `side1_score`, `side2_score`, `winner_slot`, `is_completed`, UNIQUE(`match_id`, `game_number`) | Per-game score state |
| `match_results` | `id`, `organization_id` FK, `match_id` FK (unique), `winner_registration_id`, `outcome_type` (`NORMAL`/`WALKOVER`/`RETIREMENT`/`DQ`), `score_summary`, `finalized_by`, `finalized_at` | Authoritative match outcome |
| `standings` | `id`, `organization_id` FK, `category_id` FK, `stage_id` NULLABLE FK, `registration_id` FK, `rank_position`, `played`, `won`, `lost`, `games_diff`, `points_diff` | Group & final rankings |

### Group F: Payments, Certificates, Notifications & Reports (Phases 10, 15, 17)
| Table | Key Columns & Constraints | Notes |
|---|---|---|
| `payment_orders` | `id`, `organization_id` FK, `registration_id` NULLABLE FK, `provider`, `provider_order_id` (unique), `amount_minor`, `currency`, `status`, `version` | Entry-fee orders |
| `payment_transactions` | `id`, `organization_id` FK, `payment_order_id` FK, `provider_payment_id` (unique), `method`, `amount_minor`, `status`, `raw_status` | Verified gateway attempts |
| `payment_webhook_events` | `id`, `provider`, `provider_event_id` (unique), `signature_valid`, `payload_json`, `processed_at` | Idempotent webhook log |
| `refunds` | `id`, `organization_id` FK, `payment_transaction_id` FK, `provider_refund_id`, `amount_minor`, `reason`, `status` | Capped <= settled amount |
| `financial_ledger_entries` | `id`, `organization_id` FK, `domain` (`ENTRY_FEE`/`SUBSCRIPTION`), `entry_type` (`CREDIT`/`DEBIT`), `amount_minor`, `currency`, `reference_type`, `reference_id`, `created_at` | Append-only ledger |
| `certificate_templates` | `id`, `organization_id` FK, `tournament_id` NULLABLE FK, `name`, `template_type`, `design_config_json`, `is_active` | Branded template config |
| `certificates` | `id`, `organization_id` FK, `tournament_id` FK, `template_id` FK, `player_id` FK, `category_id` NULLABLE FK, `verification_code` (unique), `file_asset_id` FK, `status` (`ACTIVE`/`REVOKED`), `issued_at` | QR-verifiable certificate |
| `notifications` | `id`, `organization_id` NULLABLE FK, `user_id` NULLABLE FK, `channel`, `recipient`, `subject`, `body`, `status`, `retry_count`, `sent_at` | Delivery & inbox tracking |
| `notification_templates` | `id`, `organization_id` NULLABLE FK, `code`, `channel`, `locale`, `subject_tpl`, `body_tpl` | `en-IN` / `hi-IN` templates |
| `report_jobs` | `id`, `organization_id` FK, `requested_by` FK, `report_type`, `format` (`PDF`/`XLSX`/`CSV`), `filters_json`, `status`, `file_asset_id` NULLABLE FK | Async export jobs |

## 2. Multi-Tenant RLS & Concurrency Safeguards
- **PostgreSQL RLS:** App connects as non-superuser role (`tournamentos_app`, no `BYPASSRLS`); `TenantConnectionAspect` sets `SET LOCAL app.current_org_id = '<uuid>'` inside `@Transactional` blocks for tenant-scoped operations, enforcing DB-level isolation on top of JPA query predicates.
- **Court Double-Booking Prevention:** `match_schedules` uses PostgreSQL `btree_gist` exclusion constraint `EXCLUDE USING gist (court_id WITH =, tstzrange(scheduled_start, scheduled_end) WITH &&) WHERE (status <> 'CANCELLED')`.
