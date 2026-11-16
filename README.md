# XProperty — Real Estate Marketplace

A three-tier real-estate marketplace: a React SPA presentation tier, an Express/TypeScript
business-logic tier, and a data tier that uses Supabase PostgreSQL when reachable and a
seeded in-process data store otherwise (so the app also runs fully offline).

## Stack

| Tier | Technology |
| --- | --- |
| Presentation | React 19, React Router 7, Vite 6, Tailwind CSS 4, lucide-react |
| Logic | Node.js, Express 5, TypeScript, tsx (dev), esbuild (prod bundle) |
| Data | Supabase PostgreSQL + Storage (optional), in-memory/DataStore fallback |
| Delivery | Express static hosting, Electron shell (`main.cjs`), Capacitor config |

## Project layout

```
server.ts                  process entry point (Vite middleware in dev, static dist in prod)
server/app.ts              Express app factory (API only) — used by tests
server/routes/             route definitions + authorization guards
server/controllers/        HTTP layer (identity always taken from the verified session)
server/services/           business logic, tokens, email delivery
server/db/                 data store, Supabase client, seed data, demo accounts
server/middleware/         auth, validation, rate limiting, security headers, errors
server/utils/              password hashing, AppError
src/                       React SPA (pages, components, contexts, API client)
supabase/                  SQL schema and versioned migrations
tests/                     node:test integration + unit tests
```

## Getting started

```bash
npm install
cp .env.example .env       # fill in the values you need
npm run dev                # http://localhost:3000 (Express + Vite middleware)
```

Production build and run:

```bash
npm run build              # dist/ SPA bundle + dist/server.cjs
npm start                  # NODE_ENV=production node dist/server.cjs
```

Desktop shell: `npm run electron:start` (expects the server on port 3000).

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | no | HTTP port (default `3000`) |
| `AUTH_TOKEN_SECRET` | **yes in production** | HMAC key for session tokens. When unset an ephemeral key is generated and every restart invalidates sessions. Use at least 16 random characters. |
| `VITE_SUPABASE_URL` | optional | Supabase project URL (also read server-side) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | optional | Supabase anon/publishable key |
| `RESEND_API_KEY`, `EMAIL_FROM` | optional | Transactional email via Resend |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | optional | SMTP email delivery |
| `ALLOW_OTP_PREVIEW` | optional | `true` only for local testing. Echoes OTP codes in API responses (never enable in production). |
| `CORS_ORIGIN` | optional | Comma-separated allow-list. Unset = reflect the request origin. |
| `TRUST_PROXY` | optional | `true` when running behind a reverse proxy so rate limiting sees client IPs. |

Without Supabase credentials the app runs on the seeded data store; without email
credentials verification codes fall back to a simulated delivery (and, in that mode only,
are echoed back so the demo remains usable).

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Buyer | `buyer@demo.com` | `password123` |
| Owner | `owner@demo.com` | `password123` |
| Admin | `admin@xproperty.com` | `password123` |

The sign-in screen autofills these. Only these fixed accounts are auto-provisioned; no
other email address can obtain a role at sign-in.

## Authentication and authorization

- Passwords are stored as salted scrypt hashes (`server/utils/password.ts`).
- Sessions use HMAC-SHA256 signed, 7-day tokens verified in
  `server/middleware/authMiddleware.ts`. Supabase Auth JWTs are also accepted when a
  Supabase session exists (verified remotely by Supabase).
- Verification codes (6 digits, 10-minute expiry, max 5 attempts) are never returned by
  the API unless `ALLOW_OTP_PREVIEW=true`, and are never written to logs.
- Auth endpoints are rate limited per IP (`server/middleware/rateLimit.ts`).

Endpoint authorization:

| Endpoint group | Access |
| --- | --- |
| `GET /api/properties`, `GET /api/properties/:id` | public |
| `POST/PATCH/DELETE /api/properties` | owner or admin; owners only their own listings |
| `GET/POST /api/messages` | authenticated, scoped to the session user |
| `GET/POST /api/viewings`, `PATCH /api/viewings/:id/status` | authenticated; owners manage their property requests, requesters may cancel their own |
| `GET/POST /api/favorites` | authenticated, scoped to the session user |
| `GET /api/reviews/seller/:id` | public |
| `POST /api/reviews` | authenticated (no self-reviews) |
| `GET /api/profiles`, `GET/PATCH /api/profiles/:id` | self or admin; role/status changes admin-only |
| `/api/admin/*` | admin only |
| `GET /api/stats/public` | public aggregates only |
| `/api/auth/*` | public with rate limiting; `/auth/me`, `/auth/change-email`, `/auth/change-password` require a session |

## Testing

```bash
npm test          # node:test via tsx (tests/api.test.ts, tests/auth.test.ts)
npm run lint      # tsc --noEmit
npm run build     # production build
```

The suite covers forged/expired tokens, the removed default-password login path, role
escalation attempts, ownership checks, verification-code disclosure, password change,
registration, and rate limiting.

## Database

- SQL schema and versioned migrations live in `supabase/` (`full_schema.sql`,
  `supabase_setup.sql`, `migrations/`). Apply them through the Supabase CLI or SQL editor.
- On startup the server pings Supabase. When reachable, seed data is synchronised and the
  data store reads/writes through Supabase; otherwise it serves the seeded in-memory store.
- Never run destructive migrations against production data.

## Known limitations

- The seeded data store is in memory: data written while Supabase is unreachable is lost on
  restart. Set up Supabase (or swap in a persistent adapter) for durable storage.
- Password resets/email changes require an email provider; without one, codes are only
  echoed in simulated delivery mode.
- `supabase/auth.admin.*` calls need a service-role key; with only the publishable key they
  fail silently by design (local credentials remain authoritative).
- Uploaded images require Supabase Storage; without it the uploader stores ephemeral
  object URLs that do not survive a reload.
- No CSP header is sent because the UI loads Google Fonts and remote imagery; review before
  adding one.


