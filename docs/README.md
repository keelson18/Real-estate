# XProperty documentation

This directory is the source of truth for how XProperty is built, secured,
deployed, tested and extended. Documents describe the code that exists today and
call out planned work explicitly, so the difference between "implemented" and
"planned" is never ambiguous.

| Document | Purpose |
| --- | --- |
| [architecture.md](./architecture.md) | System structure, request lifecycle, data model and design decisions |
| [features.md](./features.md) | Implemented feature areas and their status |
| [security.md](./security.md) | Authentication, authorization, RLS, validation and audit rules |
| [deployment.md](./deployment.md) | Environment variables, Supabase migrations, build and packaging |
| [testing.md](./testing.md) | What the automated tests cover and how to run them |
| [implementation-progress.md](./implementation-progress.md) | Phase-by-phase delivery log |
| [known-issues.md](./known-issues.md) | Known defects, gaps and external dependencies |
| [implementation-plan.md](./implementation-plan.md) | Remaining phases and acceptance criteria |

## Current status

- Stack: React 19 + Vite 6 + MUI 9 + Tailwind CSS 4 frontend, Express 5 + TypeScript API, Supabase PostgreSQL/Auth/Storage.
- Market defaults: Ghana (`GH`), Ghanaian cedi (`GHS`), square metres (`sqm`), GhanaPost GPS addresses.
- Roles: `buyer`, `renter`, `owner`, `agent`, `agency`, `admin`, `super_admin`.
- Authorization is enforced server-side on every mutating endpoint; the database enforces RLS as defence in depth.
- Automated suite: `npm test` (62 tests across 14 suites at the time of writing), `npm run lint`, `npm run build`.

## Documentation conventions

- **Implemented** means the code path exists, is used by the application and is covered by tests where practical.
- **Partial** means a working subset exists but a listed requirement is not yet complete.
- **Planned** means no production code path exists yet; it must not be described to users as available.
- When a feature needs an external credential (SMTP, SMS, maps, storage), the credential is documented in [deployment.md](./deployment.md) and the feature is not simulated.
