# Phase 02 — UI/UX Design System

**Status:** `PLANNED`

## Scope & Deliverables
- **Tokens & Tailwind Theme (`design/design-tokens/`, `apps/web/src/styles/`):** `#06182F`, `#0755FF`, `#4F20F5`, `#00DCE5`, `#F5F7FC`, `#FFFFFF`, `#0F172A`, `#64748B`, `#E2E8F0`, `#16A34A`, `#D97706`, `#DC2626`; Inter font; radii (`12px` cards, `8px` inputs); `4/8px` spacing; WCAG 2.2 AA contrast adjustments.
- **Layout Shells:** Marketing shell, Auth split/centered shell, Admin SaaS shell (`256px` expanded / `72px` collapsed sidebar, `64px` top header, breadcrumbs, org switcher, `⌘K` search trigger, profile menu), Public Tournament Portal shell, Court Display shell.
- **Reusable Components (`shared/ui/`):** KPI Card, DataTable (sort, paginate, select, empty/loading/error), FilterBar, Stepper, StatusBadge, FormField, FileUpload, Modal/Drawer (Angular CDK), Toast, ChartWrapper (ECharts), BracketSvg primitive, CalendarWrapper (FullCalendar), ConfirmDialog.
- **Localization Scaffolding:** `en-IN` default + `hi-IN` translation catalog wiring.
- **Storybook & Showcase:** Component stories + `/design-system` dev showcase route.

## Verification & Exit Gate
- Component unit tests + Storybook build pass.
- Playwright visual regression baseline & responsive overflow checks pass at `360`, `390`, `768`, `1024`, `1440`, `1920px`.
- Keyboard navigation & focus-visible checks pass across sidebar, dialogs, tables, and forms.
