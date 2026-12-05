# Testing

## 1. Commands

```bash
npm test        # tsx --test tests/api.test.ts tests/auth.test.ts tests/phase1.test.ts tests/supabaseMigration.test.ts
npm run lint    # tsc --noEmit across server + frontend TypeScript/JSX
npm run build   # Vite production build + esbuild server bundle
```

At the time of writing: **62 tests across 14 suites**, all passing.

## 2. How the suite runs

- `tests/setup.ts` is imported first and forces `NODE_ENV=test`, a deterministic token secret, empty CORS and no email credentials.
- `tests/helpers.ts` starts the real Express app on an ephemeral port via `createApp()`. No external network listener is required beyond loopback.
- `dataStore` uses its in-memory adapter only when `NODE_ENV=test`; fixtures are seeded from `tests/fixtures/seedData.ts`.
- Fixture sessions are signed by `tokenService` and accepted by `authMiddleware` only in test mode.
- Tests exercise the HTTP API through `fetch`, so middleware, validation, controllers, services and the store are all covered together.

## 3. Coverage by file

### `tests/api.test.ts`

Public and authenticated API behaviour:

- health check and JSON 404s;
- CORS disabled unless configured;
- public listings and public stats;
- authentication rejection for wrong passwords and forged tokens;
- administrative access control (anonymous/non-admin rejected, admin allowed);
- admin system status and settings validation;
- image-limit enforcement;
- property creation authorization, owner scoping and field protection;
- lifecycle/viewing/message/favorite/review/profile regression expectations;
- administrative profile management.

### `tests/auth.test.ts`

- password hashing is salted and verifiable, never plaintext;
- session-token issue/verify, forgery rejection;
- rate limiting on sign-in in the test adapter;
- no legacy default-password sign-in for unknown accounts.

### `tests/phase1.test.ts`

Ghana-first foundation and role model:

- `super_admin` satisfies administrative role checks; `admin` does not satisfy `super_admin`;
- granular permissions per role;
- privileged role assignment rules (`admin` cannot grant `super_admin`, `super_admin` can);
- GhanaPost GPS format validation;
- `/api/config/reference` exposes GHS, `GH`, regions, property/transaction types and self-signup restrictions;
- agents can publish Ghana-format listings; renters cannot publish;
- server defaults for currency/rental frequency;
- invalid GPS, currency, rental frequency and coordinates are rejected;
- paginated search returns `pagination` metadata and supports region filtering;
- administrators cannot escalate to `super_admin` or demote a `super_admin`;
- buyers cannot read audit logs.

### `tests/supabaseMigration.test.ts`

- a rejected Supabase API key is reported as disconnected;
- migration status does not expose a key preview or table leakage.

## 4. What the suite deliberately does not do

- It does not connect to the hosted Supabase project. RLS policies and SQL migrations are therefore **not** executed by `npm test`.
- It does not run browser/UI tests. Frontend correctness is checked by `tsc` (through `npm run lint`) and the production build.
- It does not exercise external email/SMS/map providers (none are configured).
- It does not validate migration syntax against PostgreSQL.

## 5. Required checks before deploying

1. `npm run lint` — no TypeScript errors.
2. `npm test` — all suites pass.
3. `npm run build` — frontend and server bundle succeed.
4. `npm run supabase:push:dry` — inspect the migration plan against the hosted project.
5. Apply migrations and manually smoke-test sign-in, listing creation, viewing transitions and an admin action.
6. Run the Supabase security/performance advisors and review RLS on new tables.

## 6. Adding tests

- Put HTTP-level tests in `tests/*.test.ts` and start the server with `startTestServer()`.
- Use `loginAs()` with the fixture constants in `tests/helpers.ts`.
- When adding a role or permission, assert both the allowed and the forbidden path.
- When adding a database column or constraint, update the corresponding migration and a Phase test that would fail if the API and schema disagree.
- Do not import `tests/fixtures/seedData.ts` from production code.
