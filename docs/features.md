# Features

Status legend: **Implemented** (production code path + used by UI/API), **Partial**
(working subset, listed gap remains), **Planned** (not built yet).

## Accounts and authentication

| Feature | Status | Notes |
| --- | --- | --- |
| Email/password sign-in via Supabase Auth | Implemented | API verifies Supabase JWTs and resolves the authoritative profile. |
| Sign-up with role selection | Implemented | UI offers buyer, renter, owner, agent; database trigger rejects any other role from sign-up metadata. |
| Email verification / password recovery | Implemented (Supabase-configured) | Requires Supabase SMTP + templates; see [deployment.md](./deployment.md). |
| Profile editing | Implemented | Whitelisted fields only; role and email are rejected by the API. |
| Account suspension | Implemented | Administrators only; suspended users receive `403 ACCOUNT_SUSPENDED`. |
| Profile verification workflow | Partial | `verification_status` and per-channel verification flags exist; approval workflow is administrative only. |
| Self-service account deletion | Planned | Self-deactivation is blocked; deletion requires a defined retention policy. |

## Listings

| Feature | Status | Notes |
| --- | --- | --- |
| Create / edit / delete listings | Implemented | Permission-gated, ownership- and agency-scoped, audited. |
| Property categories | Implemented | house, apartment, land, shop, office, warehouse, commercial, mixed_use. |
| Transaction types | Implemented | sale, rent, lease, short_let. |
| Listing status values | Implemented | draft, pending, available, reserved, sold, rented, archived. |
| Media management | Implemented | Supabase Storage upload; image count limit from platform settings; neutral placeholder when no photo exists. |
| GhanaPost GPS + coordinates | Implemented | Format and range validation server-side. |
| Amenities and rental frequency | Implemented | Persisted, filterable and displayed. |
| Listing lifecycle state machine | Partial | Status values are validated, but every owner status transition is currently accepted; explicit transition rules are planned. |
| Duplicate-listing detection | Planned | — |

## Discovery

| Feature | Status | Notes |
| --- | --- | --- |
| Text search | Implemented | `q` matches title, city, area and GPS address. |
| Filters | Implemented | status, transaction, type, price range, city, region, rental frequency, currency, owner. |
| Sorting | Implemented | newest, price ascending, price descending. |
| Server-side pagination | Implemented | Opt-in via `page`/`pageSize`; clamped to 100 per page. |
| Map discovery | Planned | Coordinates are stored but no map UI/provider is wired. |
| Saved searches | Planned | Message/viewing intent exists; saved-search CRUD does not. |
| Property comparison | Planned | — |
| Recommendations | Planned | — |

## Engagement

| Feature | Status | Notes |
| --- | --- | --- |
| Favorites | Implemented | Toggle + list, scoped to the authenticated user. |
| Messaging | Implemented | Buyer ↔ owner/agent threads, optionally property-scoped; contact reveals recorded. |
| Viewing appointments | Implemented | Pending → accepted/rejected/cancelled → completed state machine, ownership checks, notifications. |
| Reviews | Implemented | One review per buyer/seller transaction per the database constraint; seller aggregates are computed from real data. |
| Notifications | Partial | In-app notification intent is recorded as `queued`/`in_app`; user-facing inbox and external delivery providers are not built. |
| Reports and moderation queue | Planned | Audit logs exist; a report/moderation domain does not. |

## Dashboards and administration

| Feature | Status | Notes |
| --- | --- | --- |
| Owner dashboard | Implemented | Listings, viewings, inquiries, reviews, listing form. |
| Agent dashboard | Partial | Agents can publish/manage listings; there is no distinct agent workspace. |
| Agency dashboard | Planned | Agency table and affiliation exist; no agency management UI/API. |
| Admin overview | Implemented | Counters from real tables, recent activity. |
| User management | Implemented | Filter by role/status/verification, suspend/restore, role changes. |
| Property verification | Implemented | Admin-only verification flag with audit entry. |
| Platform settings | Implemented | Typed settings with server-side validation and audit. |
| Audit log viewer | Implemented | Admin-only, read-only. |
| System status | Implemented | Reports server and Supabase connectivity facts without exposing keys. |

## Localization and configuration

| Feature | Status | Notes |
| --- | --- | --- |
| GHS currency formatting | Implemented | `src/lib/format.js`, `GHS` default. |
| Area units | Implemented | sqm, sqft, acre, hectare. |
| Ghana regions and cities | Implemented | 16 regions, starter city list. |
| Rental frequencies | Implemented | daily, weekly, monthly, quarterly, semi-annual, annual. |
| Public reference endpoint | Implemented | `GET /api/config/reference`. |

## Explicitly not simulated

The following require external credentials or product decisions and are **not**
faked in the product:

- SMS, WhatsApp or push delivery (no provider configured; notification records stay `queued`).
- Email notification delivery (the email service exists for app email, but notification fan-out is not wired).
- Map tiles/geocoding (no provider key).
- Payment collection (the "featured listing fee" setting is reference-only).
