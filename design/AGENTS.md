# TournamentOS — Persistent AI Agent Instructions

## Project specification
Before implementation, read MASTER_DEVELOPMENT_PROMPT.md, docs/PROGRESS.md (when available), the approved active phase plan in docs/phases/, relevant images in design/ui-reference-images/, and relevant decisions in docs/decisions/. The master specification is authoritative.

## Non-negotiable architecture
- Web-first commercial multi-tenant SaaS; badminton-first, sport-extensible.
- Angular, TypeScript, Tailwind CSS and Angular CDK.
- Java 21, Spring Boot, API-first modular monolith.
- PostgreSQL, Redis, REST, WebSocket and SSE.
- Native Android is excluded from the current release.
- Do not replace these technologies without explicit approval.

## Execution rules
- Work only on the approved phase or work package. Inspect existing code before modifying it; preserve working functionality.
- Present a plan before major implementation. Begin with read-only Phase 00 discovery.
- Follow approved UI references and reuse design-system components. Implement actual frontend-to-backend functionality.
- Enforce tenant isolation and permissions on the server. Never hardcode production data, invent business policies, commit secrets or fabricate test results.
- Run relevant builds, tests and browser checks. Update progress and verification records after each work package. Stop at the phase approval gate.

## Safety and change management
Do not perform destructive database operations, remove unrelated user changes, force-push branches, deploy production services or modify external systems without explicit authorization.

## Completion standards
A feature is not complete until its relevant business rules, integration, security, responsive design and acceptance tests have been verified. Report blockers and failed tests accurately. Recover project state from repository documentation and Git history rather than relying on previous chat context.
