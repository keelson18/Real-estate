# Implementation progress

This log records what was actually delivered per phase, how it was verified, and
what remains. Dates are delivery dates; the repository is the source of truth.

## Phase 0 — Inspection and baseline

**Status: complete**

- Inspected the existing React/Express/Supabase application and migration chain.
- Verified the baseline before changes: `npm run lint`, `npm test` and `npm run build` were green.
- Confirmed production uses Supabase only; the in-memory store is test-only.
- Confirmed existing constraints (roles, property types, transaction/status sets, viewing statuses) and identified the mismatches addressed in Phase 1.
- Created no feature code in this phase.

## Phase 1 — Ghana-first foundation, roles and secure listing model

**Status: complete**

### Backend

- `server/config/roles.ts` (new) — seven roles, granular permissions, `roleSatisfies`, `hasPermission`, `assignableRoles`, `canAssignRole`, `canManageAccount`.
- `server/config/referenceData.ts` (new) — Ghana regions/cities, property/transaction/status/rental/area enums, amenities, GHS, GhanaPost GPS validation and `/api/config/reference` payload.
- `server/routes/configRoutes.ts` (new) — public reference endpoint wired at `/api/config`.
- `server/config/platformSettings.ts` — localization and in-app notification settings, GHS fee unit, retained legacy SMS flag.
- `server/types/index.ts` — expanded roles, property/transaction/status/rental/currency/agency/verification/GPS/amenities/coordinate fields.
- `server/middleware/authMiddleware.ts` — super-admin-aware role checks, permission guards, agency id propagation, fail-closed roles.
- `server/middleware/validator.ts` — enum/GPS/coordinate/amenity/image/rental/currency validation, whitelisted and admin-only profile fields, viewing transitions.
- `server/services/propertyService.ts` — permission-gated create/update/delete, ownership/agency scope, field whitelisting, server-derived owner/verification, real audit logs, GHS/sqm defaults, no stock images, configurable image limit.
- `server/services/notificationService.ts` (new) — truthful queued in-app notification intent; failure recording for real provider errors.
- `server/services/viewingService.ts`, `messageService.ts`, `profileService.ts`, `adminService.ts` — role-aware ownership, transition validation, audit, last-admin/super-admin protection, no hardcoded actor emails.
- `server/db/dataStore.ts` — paginated listing queries with Supabase count/range, region/rental/currency filters, sort options, real rating aggregates, safe audit actor ids, profile field updates.
- `server/controllers/*` and `server/routes/*` — paginated response, permission guards, rate limits, config route.
- `server/services/tokenService.ts` — token roles typed as `UserRole`.

### Database

- `supabase/migrations/20261205000000_ghana_first_foundation.sql` (new):
  - expands `profiles.role` to seven roles and adds agency/region/GPS/whatsapp/verification fields;
  - creates `agencies` with RLS;
  - expands property type/transaction/status/area/rental/currency constraints and adds localization/agency columns;
  - expands viewing statuses (`completed`, `cancelled`) and adds `time_slot`;
  - expands notification channels (`in_app`, `email`, …) and statuses (`queued`, …) and adds `provider`/`error`;
  - keeps sign-up limited to marketplace roles;
  - makes `is_active_admin()` accept `super_admin`;
  - adds search indexes and `updated_at` triggers.

### Frontend

- `src/lib/constants.js` — all roles/labels, self-signup roles, listing roles, property/transaction/status/rental/area enums, currencies, regions, notification/viewing enums, assignable-role helper.
- `src/lib/format.js` — GHS currency symbols, configurable currency, rental period and transaction labels.
- `src/components/PropertyCard.jsx` — neutral "No photo provided" placeholder, GHS/rental/area/type labels.
- `src/components/ui/Badge.jsx` — role/status/transaction badges for the expanded enums.
- `src/pages/Register.jsx` — buyer/renter/owner/agent signup with Ghana phone hint and role-specific copy.
- `src/pages/Explore.jsx` — region filter, enum-driven transaction/type/region selects, GH₵ labels, region-aware queries.
- `src/pages/PropertyDetail.jsx` — currency, rental period, area unit and property-type labels.
- `src/pages/OwnerDashboard.jsx` — Ghana-first listing form (region, GPS, bathrooms, area unit, rental frequency), enum-driven selects, currency/period display.
- `src/pages/Home.jsx` — stable category links.
- `src/pages/ProfileSettings.jsx` — truthful notification preferences (in-app/email, not SMS/WhatsApp).
- `src/pages/admin/UserManagement.jsx`, `UserDetailModal.jsx`, `PropertyManagement.jsx` — all roles, assignable-role options, super-admin protection, currency/period/type labels.
- `src/lib/supabaseClient.js` — region/rental/currency filters and GPS search in the direct-read helper.
- Removed stale `src/lib/audit.js` and `src/lib/notifications.js` helpers that attempted unauthorized client-side audit/notification inserts (one falsely recorded an SMS as sent).

### Tests

- `tests/phase1.test.ts` (new) — 18 tests covering roles, permissions, assignment rules, GPS validation, reference data, Ghana listing creation/defaults/rejections, pagination/region filters and escalation protections.
- `tests/fixtures/seedData.ts`, `tests/helpers.ts` — renter, agent and super-admin fixtures.
- `package.json` test script includes the new suite.

### Verification

- `npm run lint` — clean.
- `npm test` — 62 tests / 14 suites, all passing.
- `npm run build` — Vite frontend and `dist/server.cjs` built successfully.

### Known follow-ups from this phase

- Formal property status transition rules.
- Saved searches, comparison, map discovery, agency management, moderation/report domains.
- User-facing notification inbox and external delivery providers.
- Move rate-limit counters to a shared store for multi-instance deployments.

See [known-issues.md](./known-issues.md) and [implementation-plan.md](./implementation-plan.md).

## Phase 2 — Discovery and saved intent

**Status: planned**

## Phase 3 — Communication and appointments hardening

**Status: planned**

## Phase 4 — Agency, agent and verification workflows

**Status: planned**

## Phase 5 — Moderation, reporting and audit hardening

**Status: planned**

## Phase 6 — Production readiness

**Status: planned**
