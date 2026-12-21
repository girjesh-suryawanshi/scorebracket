# Phase 15 — Results, Standings and Certificates

**Status:** `PLANNED`

## Scope & Deliverables
- **Flyway Schema:** `match_results`, `standings`, `certificate_templates`, `certificates`.
- **Backend (`results`, `standings`, `certificates`):**
  - Authoritative results & standings engine (configurable ranking/tie-breaks, optional third-place playoff or dual semi-finalist bronze).
  - Category finalization lock (prevents silent downstream edits without explicit audited unfinalize/correction).
  - Branded certificate template editor config, PDFBox + ZXing QR generation (`verification_code`), bulk issuance job, revocation/reissue, public verification endpoint (`GET /api/v1/public/certificates/verify/{code}`).
- **Frontend (`results/`, `certificates/`):**
  - `/app/tournaments/:id/results` ([016](../../design/ui-reference-images/06-results-certificates/016-results-standings.png), [023](../../design/ui-reference-images/06-results-certificates/023-results-dashboard.png), [032](../../design/ui-reference-images/06-results-certificates/032-awards-results.png), [004](../../design/ui-reference-images/06-results-certificates/004-match-results-detail.png)).
  - `/app/tournaments/:id/certificates` ([014](../../design/ui-reference-images/06-results-certificates/014-certificate-management.png), [037](../../design/ui-reference-images/06-results-certificates/037-certificate-preview.png)).

## Verification & Exit Gate
- Standings tie-break unit tests, downstream edit protection tests, generated PDF byte/QR-payload verification tests, revocation check.
- Playwright visual verification against `016`, `032`, `014`, `037`.
