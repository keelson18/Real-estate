# Deployment

## 1. Prerequisites

- Node.js 20+ and npm.
- A hosted Supabase project (PostgreSQL + Auth + Storage). This repository does **not** include a local Postgres service; database-backed actions require a reachable Supabase project. The server can start in degraded mode while Supabase is unavailable.
- Supabase CLI (`npx supabase ...`).
- Optional: an SMTP provider configured inside Supabase Auth for verification/recovery emails.

## 2. Environment variables

Copy `.env.example` to `.env` and fill the values. Never commit `.env`.

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | no | HTTP port (default `3000`). |
| `SUPABASE_URL` | yes (server) | Supabase project URL. |
| `SUPABASE_SERVICE_ROLE_KEY` | yes (server) | Server-only privileged database access. |
| `VITE_SUPABASE_URL` | yes (frontend build) | Supabase project URL exposed to the browser. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | yes (frontend build) | Browser-safe publishable key. |
| `VITE_SUPABASE_ANON_KEY` | legacy fallback | Used only when no publishable key is set. |
| `CORS_ORIGIN` | no | Comma-separated allow-list; empty means same-origin only. |
| `TRUST_PROXY` | no | Set `true` behind a trusted reverse proxy. |
| `DEFAULT_CURRENCY` | no | Overrides the default listing currency (`GHS`). |
| `DEFAULT_AREA_UNIT` | no | Overrides the default area unit (`sqm`). |
| `RESEND_API_KEY`, `EMAIL_FROM`, `SMTP_*` | no | App email service only. These do **not** configure Supabase Auth email delivery. |
| `VITE_DESKTOP_URL` | Electron installer | Public HTTPS URL the desktop shell loads. |

Rules:

- Only one of `VITE_SUPABASE_PUBLISHABLE_KEY` / `VITE_SUPABASE_ANON_KEY` should be set.
- The service-role key must live in the server secret manager and must never appear in a `VITE_*` variable or the browser bundle.

## 3. Database migrations

Migrations are applied in filename order from `supabase/migrations/`. The current
chain is:

```text
20260701000000_initial_schema.sql
20260703211651_add_apartment_type_and_viewing_fields.sql
20260703211705_storage_policies_property_images.sql
20260703212242_seed_demo_properties.sql
20260704010747_admin_dashboard_schema_and_seed.sql
20260706004904_20260706_enhance_schema_indexes_audit.sql
20260706011306_20260706_reviews_contacts_enhancements.sql
20261116000000_restrict_signup_profile_roles.sql
20261116010000_remove_demo_seed_records.sql
20261116020000_persistent_property_views.sql
20261116030000_sync_auth_email_to_profile.sql
20261116040000_harden_app_data_access.sql
20261116050000_remove_direct_write_policies.sql
20261202000000_add_profile_relationship_foreign_keys.sql
20261205000000_ghana_first_foundation.sql   ← roles, agencies, localization, operational enums
```

Deploy:

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npm run supabase:push:dry     # inspect the plan first
npm run supabase:push         # applies to the linked hosted project
```

`20261205000000_ghana_first_foundation.sql` performs the following:

1. Expands `profiles.role` to `buyer, renter, owner, agent, agency, admin, super_admin`.
2. Creates `public.agencies` with RLS (public read, administrator write).
3. Adds profile agency/region/GPS/whatsapp/verification columns and expands notification preferences.
4. Adds listing region, GhanaPost GPS, coordinates, area unit, bathrooms, amenities, rental frequency, currency, agency and publication timestamps; expands property/transaction/status CHECK constraints.
5. Expands viewing statuses to include `completed`/`cancelled` and adds `time_slot`.
6. Expands notification channels/statuses and adds `provider`/`error` so in-app queued notifications can be stored truthfully.
7. Replaces `handle_new_user` so sign-up can only create marketplace roles.
8. Updates `is_active_admin()` to include `super_admin`.
9. Adds search/filter indexes and `updated_at` triggers.

**Review the dry run.** It normalises legacy `notification_logs.status = 'pending'` rows to `queued` before tightening the CHECK constraint.

After the schema is live, optional demo accounts can be created:

```bash
npm run supabase:demo-users
```

This creates confirmed buyer, renter, owner, agent and admin accounts and prints generated passwords once. Remove them before production use.

## 4. Supabase Auth configuration

- Enable email confirmation.
- Allow the deployed app URL in Auth URL configuration.
- Configure custom SMTP in the Supabase dashboard; the default sender is rate-limited.
- Use the templates in `supabase/templates/`:
  - `confirmation.html` for sign-up (must include `{{ .Token }}`).
  - `email-change.html` for email change (must include `{{ .Token }}`).
  - `password-recovery.html` for recovery (uses `{{ .ConfirmationURL }}`).
- The app's `RESEND_API_KEY`/`SMTP_*` variables do not affect Supabase Auth emails.

## 5. Build and run

```bash
npm install
npm run lint      # TypeScript check
npm test          # isolated node:test suite
npm run build     # Vite frontend + bundled dist/server.cjs
npm start         # node dist/server.cjs
```

In development:

```bash
npm run dev       # tsx server.ts with Vite middleware
```

## 6. Desktop and mobile shells

- Windows installer: set `VITE_DESKTOP_URL` to the deployed HTTPS app, then `npm run electron:build`. The installer loads the hosted app; it does not package the API or service-role key.
- Electron development: `npm run electron:dev`.
- Capacitor is present for Android/iOS builds; it is not used for desktop packaging.

## 7. External credentials still required

The following capabilities are implemented only up to the point where a provider
is needed. They must not be described to users as active until configured:

| Capability | What is missing |
| --- | --- |
| Email notification fan-out | Provider wiring from `notificationService` to `emailService`; Supabase Auth email is separate. |
| SMS / WhatsApp / push | No provider account, credentials or delivery worker. |
| Map discovery / geocoding | No map tile or geocoding provider key. |
| Payments / featured placement | No payment processor; the fee setting is reference-only. |

## 8. Production checklist

- [ ] Service-role key stored only in the server secret manager.
- [ ] `CORS_ORIGIN` set to the exact production origin(s).
- [ ] `TRUST_PROXY=true` behind a trusted reverse proxy.
- [ ] Migrations dry-run reviewed and applied.
- [ ] Supabase Auth SMTP and templates configured.
- [ ] At least one active `super_admin` exists; the last one cannot be removed.
- [ ] Demo accounts removed.
- [ ] `npm run lint`, `npm test` and `npm run build` green in CI.
- [ ] Backups and audit-log retention configured in Supabase.
