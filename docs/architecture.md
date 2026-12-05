# Architecture

## 1. System overview

XProperty is a three-tier marketplace:

```
Browser / Electron / Capacitor shell
        │  (same-origin fetch /api/*)
        ▼
Express 5 API (TypeScript)  ── server-only service-role key ──▶  Supabase
  middleware → routes → controllers → services → dataStore         ├─ PostgreSQL + RLS
                                                                   ├─ Auth (JWT)
                                                                   └─ Storage (property-images)
```

- **Presentation** — React 19, React Router 7, MUI 9, Tailwind CSS 4, Vite 6. Files live in `src/`.
- **Logic tier** — Express 5 written in TypeScript under `server/`. `server.ts` starts the process and serves the SPA in development; `server/app.ts` exports `createApp()` so integration tests can mount the API without a network listener.
- **Data and identity** — Supabase provides PostgreSQL, Auth and Storage. The API uses the service-role key; the browser only ever receives the publishable/anon key.

## 2. Request lifecycle

1. `securityHeaders` sets defensive HTTP headers.
2. `cors` allows only explicitly configured origins (`CORS_ORIGIN`); cross-origin is disabled by default.
3. JSON/URL-encoded bodies are parsed with a 15 MB limit.
4. `authMiddleware` attaches `req.user` when a valid credential is present:
   - Valid Supabase JWT → profile is loaded from `public.profiles`.
   - Unknown role values fail closed to `buyer`.
   - Suspended accounts receive `403 ACCOUNT_SUSPENDED`.
   - Invalid/expired tokens receive `401 SESSION_INVALID`.
5. Route-level guards: `requireAuth`, `requirePermission`, `requireAnyPermission`, `requireRole`, `requireSelfOrRole`.
6. `validator` middleware rejects invalid payloads before controllers run.
7. Controllers translate HTTP to service calls; services enforce ownership, role and lifecycle rules.
8. `dataStore` persists through the server-only Supabase client (production) or the in-memory adapter (`NODE_ENV=test` only).
9. Centralized `errorHandler` returns consistent JSON error envelopes; unknown `/api/*` routes return JSON 404 rather than the SPA shell.

## 3. Directory map

```text
server.ts                    process entry (Vite middleware in development)
server/app.ts                Express app factory
server/config/               roles, reference data, platform settings
server/middleware/           auth, validation, rate limit, security headers, errors
server/routes/               route tables and authorization guards
server/controllers/          HTTP handlers
server/services/             business rules (property, viewing, messaging, admin, …)
server/db/                   Supabase client and data access layer
server/types/                shared domain types
src/                         React pages, components, contexts, API client, constants
supabase/migrations/         versioned SQL schema and RLS policies
supabase/templates/          Supabase Auth email templates
tests/                       node:test suites, helpers and fixtures
docs/                        this documentation set
```

## 4. Domain model

### Core tables

| Table | Purpose |
| --- | --- |
| `profiles` | One row per `auth.users` account: name, email, phone, role, activation, verification metadata, agency affiliation, notification preference. |
| `properties` | Listings: ownership, type, transaction, price, location, region, GhanaPost GPS, coordinates, size/unit, rooms, bathrooms, amenities, media, status, verification, agency attribution. |
| `agencies` | Agency directory record with verification and owner relationship (introduced by `20261205000000_ghana_first_foundation.sql`). |
| `messages` | Buyer ↔ owner/agent conversations, optionally scoped to a property. |
| `viewing_requests` | Appointment requests with a server-enforced status transition machine. |
| `favorites` | Saved properties per user (unique user/property pair). |
| `reviews` | Ratings and comments about a seller. |
| `seller_contact_reveals` | Audit of when buyer contact details were shared with a seller. |
| `property_views` / `properties.views_count` | View analytics. |
| `notification_logs` | Truthful record of notification intent and provider outcome. |
| `audit_logs` | Immutable administrative action trail. |
| `platform_settings` | Runtime-editable settings defined in `server/config/platformSettings.ts`. |

### Relationships

- `profiles.id` → `auth.users.id` (cascade delete).
- `properties.owner_id` → `profiles.id`; `properties.agency_id` → `agencies.id`.
- `profiles.agency_id` → `agencies.id`.
- `messages.sender_id` / `receiver_id` → `auth.users.id`; `messages.property_id` → `properties.id`.
- `viewing_requests.user_id` → `profiles.id`; `property_id` → `properties.id`.
- Foreign-key constraints were hardened in `20261202000000_add_profile_relationship_foreign_keys.sql`.

## 5. Roles and permissions

The authoritative definitions live in `server/config/roles.ts`.

| Role | Intent |
| --- | --- |
| `buyer` | Browse, favourite, message, request viewings. |
| `renter` | Rental-focused buyer; same marketplace capabilities. |
| `owner` | Create and manage own listings. |
| `agent` | Manage listings on behalf of owners; may be affiliated with an agency. |
| `agency` | Agency account with listing and agent-management capabilities. |
| `admin` | Platform administration: users, verification, settings, audit, moderation. |
| `super_admin` | Strict superset of `admin`, including privileged role assignment. |

Key rules:

- `roleSatisfies('super_admin', <any known role>)` is true; `admin` does **not** satisfy `super_admin`.
- Permissions are granular strings (`property.create`, `property.update.any`, `admin.settings.manage`, …). Routes request a permission, not a literal role, wherever possible.
- Public sign-up may only produce `buyer`, `renter`, `owner` or `agent`. The database trigger also enforces this, independent of client metadata.
- Role changes never happen through profile updates; they use the dedicated admin endpoint with escalation checks.
- `admin` may assign `buyer`, `renter`, `owner`, `agent`, `agency`; only `super_admin` may assign `admin` or `super_admin`.
- The last active administrator and the last active super administrator cannot be suspended or demoted.

## 6. Localization

`server/config/referenceData.ts` is the server source of truth and is exposed publicly at `GET /api/config/reference`. It defines:

- country `GH`, default currency `GHS` (configurable with `DEFAULT_CURRENCY`), default area unit `sqm` (configurable with `DEFAULT_AREA_UNIT`);
- the 16 Ghana regions and popular starter cities;
- property types, transaction types, statuses, rental frequencies, area units and amenities;
- the GhanaPost GPS format `GA-184-6204` with validator regex `^[A-Z]{2}-\d{3}-\d{4}$`.

`src/lib/constants.js` mirrors the labels for rendering, and `src/lib/format.js` formats GHS values and rental periods. New listings default to `GHS`/`sqm`; the server never trusts a currency supplied by an unauthenticated client without validating it against the supported set.

## 7. Search and pagination

- Public listing search supports `q`, `status`, `transactionType`, `propertyType`, `minPrice`, `maxPrice`, `city`, `region`, `rentalFrequency`, `currency`, `ownerId` and `sortBy`.
- Pagination is opt-in: clients that send `page`/`pageSize` receive a `pagination` object with `page`, `pageSize` and `total`; legacy clients that omit it receive the previous array response.
- `pageSize` is clamped to 1–100; `page` is clamped to ≥ 1.
- Sorting: `newest` (default), `price_asc`, `price_desc`.
- Database indexes back region, rental frequency, currency, agency, GPS address, location and amenities filters.

## 8. Design decisions

| Decision | Rationale |
| --- | --- |
| Server-side authorization on every mutation | Client checks are UX only; the API and RLS are authoritative. |
| Service-role key never leaves the server | Browser uses the publishable key; direct table writes were revoked. |
| GHS + `sqm` defaults, configurable | Ghana-first without hard-coding a single market. |
| No stock photo fallback | Missing media renders a neutral "No photo provided" placeholder instead of implying a property photo exists. |
| Notifications start as `queued`/`in_app` | The platform never claims an SMS/email/WhatsApp delivery that no provider performed. |
| Opt-in pagination | Preserves existing client behaviour while enabling scalable search. |
| Dedicated role endpoint | Centralises privilege-escalation and last-admin protection. |
| Test-only in-memory adapter | Tests are isolated from the hosted database; production always uses Supabase. |
