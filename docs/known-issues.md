# Known issues and gaps

Items are ordered by risk. "Production impact" describes what a user or operator
would observe today.

## High priority

### 1. Property status transitions are not constrained

- **Where:** `server/services/propertyService.ts`, `server/middleware/validator.ts`.
- **Behaviour:** `status` is validated against the allowed set, but an owner can move a listing between any two statuses (for example `sold → available`) without a transition rule.
- **Impact:** lifecycle history can be inconsistent; reporting on sold/rented inventory may drift.
- **Plan:** define an explicit transition table (draft → pending → available → reserved → sold/rented/archived) and reject invalid transitions with `INVALID_STATUS_TRANSITION`. Add tests for owner and admin paths.

### 2. Rate limits are per-process

- **Where:** `server/middleware/rateLimit.ts`.
- **Behaviour:** counters live in memory.
- **Impact:** multiple API instances each enforce their own window, so effective limits multiply.
- **Plan:** back the limiter with Redis (or a Supabase table) before horizontal scaling.

### 3. Some frontend reads bypass the API

- **Where:** `src/pages/Explore.jsx`, `src/components/PropertyGrid.jsx` (`fetchPropertiesFromDb`), `src/contexts/AuthContext.jsx` (profile fallback).
- **Behaviour:** the browser queries Supabase directly for public data and a profile fallback.
- **Impact:** filter/format parity can drift from the API, and RLS changes can break the UI silently.
- **Plan:** route all reads through `/api/*`; keep direct Supabase access limited to Auth and Storage uploads.

### 4. (Resolved in Phase 1) Legacy client-side audit/notification helpers

- **Was:** `src/lib/audit.js` and `src/lib/notifications.js` attempted direct table inserts (including `channel: 'sms'`, `status: 'sent'`).
- **Now:** removed. Server services (`propertyService`, `viewingService`, `messageService`, `adminService`) are the only writers of audit and notification rows.

## Medium priority

### 5. Notification inbox and delivery providers

- **Behaviour:** notifications are recorded as `queued`/`in_app`; there is no user-facing inbox and no email/SMS/WhatsApp/push worker.
- **Impact:** users see no in-app notification feed yet; administrators can inspect logs.
- **Plan:** build a notification list/mark-read API and UI, then add provider adapters that record real delivery outcomes.

### 6. Agency domain is data-only

- **Behaviour:** `agencies` table, `profiles.agency_id` and `properties.agency_id` exist and are enforced in service scope, but there is no agency CRUD, membership management or agency dashboard.
- **Impact:** agencies cannot self-manage; only administrators can write the table directly through the service role.
- **Plan:** agency profile CRUD, agent invitations/membership, agency listing roll-ups.

### 7. Verification workflow is administrative only

- **Behaviour:** `verification_status`, `email_verified`, `phone_verified`, `id_verified` and `properties.is_verified` exist; there is no submission/review queue or document upload.
- **Impact:** verification is a manual database/admin action.
- **Plan:** verification requests, evidence storage, reviewer queue and notifications.

### 8. Saved searches, comparison and map discovery are missing

- **Behaviour:** no tables, endpoints or UI.
- **Impact:** users cannot save filters, compare shortlisted properties or browse a map.
- **Plan:** Phase 2 from [implementation-plan.md](./implementation-plan.md).

### 9. Reports and moderation queue are missing

- **Behaviour:** no report table or moderation workflow; only property verification and audit logs exist.
- **Impact:** users have no structured way to report a listing or user.
- **Plan:** report intake, triage states, moderator notes and audit integration.

### 10. Administrator statistics load whole tables

- **Behaviour:** some admin counters derive from broad table reads rather than aggregate queries.
- **Impact:** dashboard latency grows with data volume.
- **Plan:** replace with SQL aggregates/RPCs and paginate activity lists.

## Low priority / maintenance

### 11. Direct `select('*')` profile reads

- **Where:** several services and migration-era code.
- **Impact:** new columns are exposed unintentionally and payloads grow.
- **Plan:** select explicit public columns per use case.

### 12. Test suite does not execute SQL migrations

- **Behaviour:** migration correctness is checked by dry-run and manual application, not by `npm test`.
- **Impact:** schema/API drift is caught only at deploy or runtime.
- **Plan:** add an ephemeral Postgres (or Supabase branch) CI job that applies migrations and runs RLS smoke tests.

### 13. Frontend has no component/e2e tests

- **Behaviour:** frontend is covered by type-checking and the production build only.
- **Impact:** UI regressions depend on manual testing.
- **Plan:** add Playwright smoke tests for sign-in, listing creation and admin role changes.

### 14. Demo script creates privileged accounts

- **Behaviour:** `npm run supabase:demo-users` creates confirmed accounts including `admin`.
- **Impact:** accidental production use would create test credentials.
- **Plan:** require an explicit non-production flag and delete demo accounts in the same command or CI cleanup.
