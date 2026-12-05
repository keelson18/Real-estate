# Implementation plan

Remaining work is grouped into phases. Each phase must keep the existing suite
green, add regression tests for new authorization paths, update `docs/`, and
report files changed, migrations, security impact and test results.

## Phase 2 — Discovery and saved intent

**Goal:** make finding and shortlisting property a first-class, server-backed workflow.

Scope:

- Saved searches: table (`saved_searches`), CRUD endpoints scoped to the authenticated user, optional in-app alert intent when a matching listing is created.
- Comparison: client shortlist of up to N listing ids, server endpoint to fetch a validated comparison set, comparison UI.
- Map discovery: store coordinates (already present), add bounding-box/radius filters to the API, integrate a map provider behind an environment key; show a clear "map unavailable" state without a key.
- Search quality: index-backed `q` search, price/area normalisation, explicit empty/loading/error states.

Acceptance criteria:

- Users can save, list and delete their own searches; other users cannot read them.
- Comparison endpoint rejects malformed/foreign ids and returns only public fields.
- Radius search validates bounds and never scans unbounded tables.
- No map provider key is required for the rest of the marketplace to work.
- Tests cover ownership, validation and pagination.

## Phase 3 — Communication and appointments hardening

**Goal:** make messaging and viewings reliable and fully observable.

Scope:

- User-facing notification inbox: list, unread count, mark-read, pagination; server-side only.
- Message read-state and thread pagination; guard against self-messaging and cross-property leakage.
- Viewing availability: owner-defined slots, conflict detection, timezone-safe dates, completion flow.
- Notification provider adapters: email first (using the existing email service), recording real `sent`/`failed` outcomes; SMS/WhatsApp/push remain disabled unless configured.
- Rate limits on message/viewing creation and shared-store limiter.

Acceptance criteria:

- A user can only see notifications and threads they participate in.
- Delivery status reflects the actual provider response; unconfigured channels remain `queued` or `skipped`, never `sent`.
- Viewing transitions remain enforced and conflict-free.
- Tests cover forbidden access, duplicate bookings and provider failure recording.

## Phase 4 — Agency, agent and verification workflows

**Goal:** turn agency and verification data into usable workflows.

Scope:

- Agency CRUD (create, update, logo, region, GPS), membership and agent invitations.
- Agency dashboard: listings, agents, inquiries, performance.
- Agent workspace: assigned listings and client activity.
- Verification requests: document metadata/storage, reviewer queue, approve/reject with audit, notifications.
- Enforce that only agency owners/admins can manage agency membership.

Acceptance criteria:

- Agency membership changes are server-authorized and audited.
- Agents cannot manage agencies they do not belong to.
- Verification decisions require `property.verify` or the profile-verification permission and write audit rows.
- Tests cover cross-agency access attempts and last-owner protection for agencies.

## Phase 5 — Moderation, reporting and audit hardening

**Goal:** give users and administrators a safe reporting and moderation path.

Scope:

- `reports` table with target type/id, reason, details, reporter, status and resolution.
- Intake endpoints for listings, users and messages; deduplication and rate limits.
- Moderator queue with triage states, notes, listing/user actions and audit entries.
- Audit hardening: append-only enforcement, retention policy, optional hash chaining for tamper evidence.
- Sensitive-action review: suspension, verification, role change, deletion.

Acceptance criteria:

- Reporters cannot read other users' reports.
- Moderation actions require `moderation.report.*` permissions.
- Every moderation action produces an immutable audit entry.
- Tests cover reporter isolation, moderator authorization and resolution auditing.

## Phase 6 — Production readiness

**Goal:** close the operational gaps in [known-issues.md](./known-issues.md).

Scope:

- Shared rate-limit store.
- SQL aggregate statistics and paginated admin activity.
- Explicit column selection instead of `select('*')`.
- CI job that applies migrations to an ephemeral Postgres/Supabase branch and runs RLS smoke tests.
- Playwright smoke tests for sign-in, listing creation, viewing acceptance and admin role change.
- Observability: structured request/error logs, health/readiness endpoints, alert hooks.
- Backups, retention and incident runbook.
- Final documentation pass and production checklist sign-off.

Acceptance criteria:

- Migrations are verified in CI, including RLS deny cases.
- Admin dashboard queries stay fast on large datasets.
- No client-side code path writes authoritative audit or notification rows.
- Production checklist in [deployment.md](./deployment.md) is fully checked.

## Cross-phase engineering rules

1. Never remove working functionality without a replacement and a regression test.
2. Every new mutating endpoint: auth guard → permission → validation → service ownership check → audit.
3. Every new table: RLS enabled, explicit policies, no direct browser writes.
4. Every new enum: defined once in `server/config/referenceData.ts` (or `roles.ts`) and mirrored in `src/lib/constants.js`.
5. Every phase ends with `npm run lint`, `npm test`, `npm run build` and an updated progress log.
6. Features that require external credentials are documented as disabled, not simulated.
