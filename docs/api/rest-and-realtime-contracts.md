# TournamentOS — REST & Realtime Contracts (`/api/v1`)

**Standards:** OpenAPI 3.1 (`contracts/openapi/tournamentos-v1.yaml`), DTOs only, RFC 9457 `application/problem+json` error responses, `X-Correlation-Id` header on all requests/responses, cursor/page pagination (`page`, `size`, `sort`), `Idempotency-Key` header on payment/scoring/registration mutations, `If-Match` / `version` for optimistic concurrency.

## 1. REST Resource Groups (`/api/v1`)

### Authentication & Multi-Tenancy
- `POST /api/v1/auth/register-organization` — Transactional user + organization + owner membership + verification token
- `POST /api/v1/auth/verify-email` / `POST /api/v1/auth/resend-verification`
- `POST /api/v1/auth/login` / `POST /api/v1/auth/logout` / `GET /api/v1/auth/me`
- `POST /api/v1/auth/forgot-password` / `POST /api/v1/auth/reset-password`
- `GET /api/v1/organizations` / `POST /api/v1/organizations/switch`
- `GET/PATCH /api/v1/organizations/{orgId}` / `POST /api/v1/organizations/{orgId}/logo`
- `GET/POST /api/v1/organizations/{orgId}/invitations` / `POST /api/v1/invitations/{token}/accept`
- `GET/PATCH/DELETE /api/v1/organizations/{orgId}/members/{memberId}`

### Subscriptions & Entitlements
- `GET /api/v1/subscriptions/plans` — Public/org plan catalog
- `GET /api/v1/organizations/{orgId}/subscription` — Active plan, usage, entitlements
- `POST /api/v1/organizations/{orgId}/subscription/activate-trial` / `POST .../change-plan` / `POST .../cancel`
- `GET /api/v1/organizations/{orgId}/subscription/invoices`

### Tournaments, Categories, Venues & Players
- `GET/POST /api/v1/tournaments` | `GET/PATCH /api/v1/tournaments/{id}` | `POST .../duplicate` | `POST .../transition`
- `GET/POST /api/v1/tournaments/{id}/categories` | `PATCH/DELETE /api/v1/categories/{catId}`
- `GET/POST /api/v1/tournaments/{id}/staff` | `DELETE /api/v1/tournaments/{id}/staff/{staffId}`
- `GET/POST /api/v1/venues` | `GET/POST /api/v1/venues/{venueId}/courts` | `PUT /api/v1/courts/{courtId}/availability` | `POST /api/v1/courts/{courtId}/blocks`
- `GET/POST /api/v1/players` | `GET/PATCH /api/v1/players/{id}` | `POST /api/v1/players/import` (preview + commit)
- `GET/POST /api/v1/tournaments/{id}/registrations` | `POST .../check-in` | `POST .../withdraw` | `PATCH .../eligibility`

### Draws, Scheduling, Match Operations & Scoring
- `GET/POST /api/v1/categories/{catId}/draws/generate` | `PATCH /api/v1/draws/{drawId}/placements` | `POST /api/v1/draws/{drawId}/publish`
- `GET /api/v1/tournaments/{id}/schedule` | `POST .../schedule/auto` | `PATCH /api/v1/matches/{matchId}/schedule` | `POST .../schedule/publish`
- `POST /api/v1/matches/{matchId}/umpire-assignment` | `POST .../call-to-court` | `POST .../outcome` (walkover/retire/DQ/abandon)
- `POST /api/v1/matches/{matchId}/scoring-sessions` (acquire/release lock)
- `POST /api/v1/matches/{matchId}/scoring-events` — Authoritative command (`scoringSessionId`, `clientEventId`, `expectedVersion`, `actionType`, `payload`)
- `GET /api/v1/matches/{matchId}/scoring-state` (snapshot + `sequence` + `version`)

### Results, Certificates, Payments, Reports & Admin
- `GET /api/v1/categories/{catId}/results` | `GET .../standings` | `POST .../finalize`
- `GET/POST /api/v1/tournaments/{id}/certificate-templates` | `POST .../certificates/generate` | `POST /api/v1/certificates/{certId}/revoke`
- `POST /api/v1/payments/orders` | `POST /api/v1/payments/webhooks/razorpay` (raw body + HMAC) | `POST /api/v1/payments/{txId}/refund`
- `GET /api/v1/organizations/{orgId}/analytics/summary` | `POST /api/v1/reports/jobs` | `GET /api/v1/reports/jobs/{jobId}/download`
- `GET /api/v1/public/tournaments/{slug}` (+ `/categories`, `/draws`, `/schedule`, `/matches`, `/results`, `POST /registrations`, `GET /certificates/verify/{code}`)
- `GET/PATCH /api/v1/admin/organizations`, `/admin/plans`, `/admin/audit-logs`, `/admin/health`

## 2. Realtime Contracts (STOMP & SSE)

### Authenticated WebSocket/STOMP (`/ws`)
- **Auth:** Session cookie handshake + tenant/tournament/match authorization on `SUBSCRIBE`.
- **Topics:**
  - `/topic/org/{orgId}/tournaments/{tournamentId}/operations` — Court status, match calls, schedule updates
  - `/topic/org/{orgId}/matches/{matchId}/scoring` — Authoritative score snapshots, active session owner, `sequence`
  - `/topic/org/{orgId}/courts/{courtId}/display` — Court TV display feed

### Public Read-Only SSE
- **Endpoint:** `GET /api/v1/public/tournaments/{slug}/live-stream` (supports `Last-Event-ID`).
- **Event Payload:** `{ "sequence": 42, "tournamentId": "...", "matchId": "...", "matchVersion": 14, "status": "IN_PROGRESS", "currentGame": 2, "games": [...], "servingSide": 1, "committedAt": "..." }`

### Sequence, Reconnect & Deduplication Behavior
1. Every broadcast carries a monotonically increasing per-match/stream `sequence`.
2. Clients store `lastSequence`. On reconnect or detected gap (`incoming.sequence > lastSequence + 1`), client immediately fetches `GET /scoring-state` (or public tournament snapshot) and reconciles state before applying subsequent deltas.
3. Clients display live connection status (`CONNECTED` / `RECONNECTING` / `DISCONNECTED`) and `lastUpdatedAt`; scoring controls disable submission while `DISCONNECTED` or locked by another session.
