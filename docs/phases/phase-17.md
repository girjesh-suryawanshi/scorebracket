# Phase 17 — Analytics, Reports and Notifications

**Status:** `PLANNED`

## Scope & Deliverables
- **Flyway Schema:** `notifications`, `notification_templates`, `report_jobs`.
- **Backend (`analytics`, `reporting`, `notifications`):**
  - Traceable SQL/aggregation analytics for organization, tournament, category, player win/completion rates, court utilization, and financial collections (strictly derived from real DB records; no shot/rally heatmaps unless tracking telemetry exists).
  - Async `report_jobs` worker generating PDF (PDFBox), Excel (Apache POI), and CSV (formula-escaped) stored in S3/MinIO with tenant-authorized download endpoint.
  - Transactional notification templates (`en-IN`, `hi-IN`), bounded exponential retries, user/org preferences.
- **Frontend (`analytics/`):**
  - `/app/analytics` ([007](../../design/ui-reference-images/08-analytics-reports/007-analytics-reports.png), [015](../../design/ui-reference-images/08-analytics-reports/015-analytics-overview.png)), `/app/tournaments/:id/analytics` ([020](../../design/ui-reference-images/08-analytics-reports/020-tournament-analytics.png)), `/app/reports/new` ([010](../../design/ui-reference-images/08-analytics-reports/010-generate-report.png)), `/app/reports/:jobId` ([040](../../design/ui-reference-images/08-analytics-reports/040-report-view.png)), `/app/notifications`.

## Verification & Exit Gate
- Metric reconciliation tests (analytics totals match raw DB rows), CSV/XLSX formula-injection sanitization tests, cross-tenant report download `403`/`404` tests, non-blocking async job execution test.
- Playwright ECharts rendering & report download verification.
