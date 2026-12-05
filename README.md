# XProperty

XProperty is a real-estate marketplace built with React, Express, and Supabase. Supabase
provides the persistent PostgreSQL database and Auth service. The server does not start
without a reachable Supabase project; there is no local database or demo-data fallback.

## Stack

| Tier | Technology |
| --- | --- |
| Presentation | React 19, MUI 9, React Router 7, Vite 6, Tailwind CSS 4 |
| API | Node.js, Express 5, TypeScript |
| Data and authentication | Supabase PostgreSQL and Supabase Auth |
| Delivery | Express static hosting, Electron shell, Capacitor configuration |

## Project layout

```text
server.ts                  server entry point (Vite middleware in development)
server/app.ts              Express API factory
server/routes/             API routes and authorization guards
server/controllers/        HTTP controllers
server/services/           business logic and Supabase diagnostics
server/db/                 Supabase client and data access layer
src/                       React pages, components, contexts and API client
supabase/                  schema and versioned SQL migrations
tests/                     node:test suite and isolated fixture data
```

## Setup

Create a hosted Supabase project and configure Supabase Auth email delivery. Configure
the project environment, then link the CLI to the hosted project before deploying
migrations:

```bash
npm install
cp .env.example .env
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npm run supabase:push:dry
npm run supabase:push
npm run supabase:demo-users
npm run dev
```

The Supabase CLI configuration contains project metadata only; this repo does not
configure a local Postgres service. The migration scripts always pass `--remote` so
they target the linked hosted project. Review the dry-run output before applying.
`supabase:demo-users` creates confirmed hosted test accounts for the buyer, renter,
owner, agent and admin roles and prints generated passwords once. Remove these
accounts before using the project with real users.

## Desktop app (Windows)

Run `npm run electron:dev` to start the Express/Vite development server and open the
Electron window. To build the Windows installer, set `VITE_DESKTOP_URL` in `.env` to
the public HTTPS URL of the deployed XProperty web app, then run
`npm run electron:build`. The installer loads that hosted app and its same-origin API;
it does not package the server or the Supabase service-role key. Capacitor CLI is for
Android and iOS builds, not desktop packaging.

The server requires `SUPABASE_URL` (or `VITE_SUPABASE_URL`) and
`SUPABASE_SERVICE_ROLE_KEY`. Keep the service-role key in the server secret manager;
never expose it to the browser. The frontend uses `VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY`, or `VITE_SUPABASE_ANON_KEY` for projects using
legacy API keys. Set only one browser key; the service-role key must remain server-only.

```bash
npm run build
npm start
```

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | no | HTTP port (default `3000`) |
| `SUPABASE_URL` | yes on server | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | yes on server | Server-side database access; secret only |
| `VITE_SUPABASE_URL` | yes in frontend build | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | yes in frontend build | Browser-safe Supabase key |
| `VITE_SUPABASE_ANON_KEY` | legacy fallback | Browser-safe legacy anon key, used only when no publishable key is set |
| `VITE_DESKTOP_URL` | yes for Electron installer | Public HTTPS URL of the deployed XProperty web app |
| `CORS_ORIGIN` | no | Comma-separated allowed origins |
| `TRUST_PROXY` | no | Set to `true` behind a trusted reverse proxy |
| `DEFAULT_CURRENCY` | no | Default listing currency (GHS) |
| `DEFAULT_AREA_UNIT` | no | Default area unit (sqm) |

## Authentication and data

- Supabase Auth handles sign-in, registration, email verification, password recovery,
  and email changes.
- Auth emails are sent by the hosted Supabase project, not the app's `RESEND_API_KEY`
  or `SMTP_*` settings. Configure a custom SMTP provider in the Supabase Dashboard
  under Authentication → SMTP Settings; the default sender is restricted and
  rate-limited. For Resend, use host `smtp.resend.com`, port `465`, username
  `resend`, and the Resend API key as the SMTP password. Set the sender address to
  one of the domains verified in Resend. Do not commit the API key.
- The registration and email-change screens verify six-digit codes. In Authentication
  → Email Templates, use `supabase/templates/confirmation.html` for Confirm signup
  and `supabase/templates/email-change.html` for Change email; both templates must
  include `{{ .Token }}`. Set their subjects to “Your XProperty email verification
  code” and “Your XProperty email change verification code,” respectively. The
  password recovery flow uses a redirect link, so use
  `supabase/templates/password-recovery.html` with `{{ .ConfirmationURL }}` and a
  subject such as “Reset your XProperty password.” Enable email confirmations and
  allow the deployed app URL in the Auth URL configuration.
- The API verifies Supabase JWTs and reads authorization roles and account status from
  `profiles`. Editable user metadata cannot grant administrator privileges.
- Application data mutations go through the server API, which uses the server-only
  service-role key. The browser key is not granted direct write access to application
  tables; in-memory data maps are used only by the isolated test adapter.
- `tests/fixtures/seedData.ts` contains test fixtures and is not imported by the server.
- `20261116010000_remove_demo_seed_records.sql` removes only the fixed IDs used by known
  project demo fixtures. Review the target project before applying migrations.

API authorization is enforced server-side: listings and marketplace aggregates are
public; property changes are owner/agent/agency/admin scoped; messages, viewings,
favorites and profile operations are scoped to the authenticated user; admin routes
require a granular administrative permission. The role model is `buyer`, `renter`,
`owner`, `agent`, `agency`, `admin` and `super_admin`, with `super_admin` as a strict
superset of `admin`. The database independently restricts sign-up roles and enforces
RLS as defence in depth.

## Documentation

Architecture, features, security, deployment, testing, implementation progress and
known issues are documented in [`docs/`](./docs/README.md). Start there before
extending the API or database.

## Validation

```bash
npm test
npm run lint
npm run build
```

Tests use fixture data and test-only sessions. They do not verify a live Supabase
project. Apply migrations and verify authentication, table permissions, and storage in
the configured Supabase environment before deployment.

## Known limitations

- A live Supabase connection and service-role secret are required to run the server;
  live database behavior cannot be confirmed by the offline test suite.
- Uploaded images require the configured Supabase Storage bucket and policies.
- Production readiness depends on applying and reviewing the SQL migrations and setting
  appropriate Supabase Auth email templates and delivery limits.
