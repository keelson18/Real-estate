# Security

## 1. Security model

XProperty assumes the browser is untrusted. Every privileged decision is made in
the logic tier and backed by database RLS policies. The service-role key is used
only by the server process and is never sent to the browser.

```
client role claim (untrusted) ─┐
                               ├─▶ server reads profiles.role (authoritative)
Supabase JWT (verified) ───────┘        │
                                        ├─▶ route permission guard
                                        ├─▶ service ownership/lifecycle check
                                        └─▶ database RLS (defence in depth)
```

## 2. Authentication

- Production sign-in is Supabase Auth. The API calls `auth.getUser(token)` to verify the JWT; it does not decode and trust claims locally.
- `authMiddleware` loads the profile from `public.profiles` and uses the stored `role`, never editable `user_metadata`.
- Unrecognised stored roles fail closed to `buyer`.
- Missing/invalid credentials produce `401`; suspended accounts produce `403 ACCOUNT_SUSPENDED`.
- Test-only session tokens are accepted only when `NODE_ENV=test` and are signed by `tokenService`.
- Start-up requires a reachable Supabase project; there is no local database or demo fallback in production.

## 3. Authorization

Authoritative role and permission definitions: `server/config/roles.ts`.

### Role hierarchy

- `super_admin` satisfies every known role check (`roleSatisfies`).
- `admin` does not satisfy `super_admin`.
- Marketplace roles (`buyer`, `renter`, `owner`, `agent`, `agency`) cannot reach administrative endpoints.

### Permission guards

Administrative routes use granular permissions:

| Endpoint | Permission |
| --- | --- |
| `GET /api/admin/stats` | `admin.dashboard` |
| `PATCH /api/admin/properties/:id/verify` | `property.verify` |
| `PATCH /api/admin/users/:id/role` | `user.assign_role` |
| `GET /api/admin/audit-logs` | `admin.audit.read` |
| `GET /api/admin/notification-logs` | `admin.notifications.read` |
| `GET/PATCH /api/admin/settings*` | `admin.settings.manage` |
| `GET /api/admin/system-status`, `/supabase/status` | `admin.dashboard` |

### Privilege-escalation controls

- Role changes only via `PATCH /api/admin/users/:id/role`.
- `admin` may assign `buyer`, `renter`, `owner`, `agent`, `agency`.
- Only `super_admin` may assign `admin` or `super_admin`.
- An `admin` cannot modify or suspend another `admin` or a `super_admin`.
- The last active administrator and last active super administrator cannot be demoted or suspended.
- Profile updates reject `role` and `email` fields outright.
- Listings cannot set `owner_id` or `is_verified` from the client; the server derives both.

### Resource ownership

- Property update/delete: owner, same agency, or a role with `property.update.any` / `property.delete.any`.
- Viewings: requester may only cancel; owner/agency decides accepted/rejected/completed; admins may intervene.
- Messages: users only read/send their own conversations; contact reveals require the seller to own the referenced property.
- Profiles: self or administrator only.

## 4. Input validation

`server/middleware/validator.ts` enforces:

- enums from `server/config/referenceData.ts` (property type, transaction type, status, rental frequency, area unit, currency);
- GhanaPost GPS format `^[A-Z]{2}-\d{3}-\d{4}$`, normalised to uppercase;
- latitude `[-90, 90]`, longitude `[-180, 180]`;
- bathrooms `0–50`, non-negative prices/sizes;
- image and amenity arrays with length/type limits;
- review rating `1–5` and comment length;
- viewing status transitions and message payload shape;
- whitelisted profile fields; administrator-only fields are separated from self-editable fields.

Validation failures return `400` with a descriptive message and never reach the
data layer.

## 5. Database security (RLS)

- RLS is enabled on application tables.
- The initial permissive write policies were removed by `20261116050000_remove_direct_write_policies.sql`; `20261116040000_harden_app_data_access.sql` revokes `INSERT/UPDATE/DELETE` from `anon` and `authenticated` on application tables.
- Public read access is limited to marketplace data (`properties`, public profile fields, reviews).
- Administrative policies use `public.is_active_admin()`, which now requires `role IN ('admin','super_admin')` and `is_active = true`.
- The service-role key bypasses RLS by design and remains server-only.
- `20261205000000_ghana_first_foundation.sql` adds the agencies table with public read and administrator-only writes.

## 6. Rate limiting

In-process rate limiting is applied to:

- sign-in in the test adapter: 20 attempts / 15 minutes per key;
- listing writes: 120 changes / 10 minutes per key.

For multi-instance deployments, move counters to a shared store (for example
Redis) so limits are global. This is tracked in [known-issues.md](./known-issues.md).

## 7. Audit integrity

- Administrative actions (role change, suspension/restore, verification, settings, property create/update/delete, viewing status) write to `audit_logs`.
- Audit rows record actor id/email, action, target type/id/label, metadata and timestamp.
- Actor identity is taken from the verified session, not from request bodies.
- Audit log reads require `admin.audit.read`; there is no update/delete API for audit rows.
- If the actor id is not a UUID (test fixtures), the store omits `actor_id` rather than writing an invalid foreign key.

## 8. Secrets and headers

- `SUPABASE_SERVICE_ROLE_KEY` is server-only. `VITE_*` keys are browser-safe publishable/anon keys.
- `x-powered-by` is disabled; security headers are applied by `securityHeaders`.
- CORS is same-origin by default and requires an explicit allow-list for other origins.
- Authentication/error responses avoid leaking stack traces.

## 9. Security checklist for new endpoints

1. Is the route authenticated (`requireAuth`) unless intentionally public?
2. Does it request the narrowest permission or role?
3. Does the service re-check ownership/agency scope, not just the route guard?
4. Is every field validated and whitelisted before persistence?
5. Are server-derived fields (`owner_id`, `is_verified`, counters) rejected from input?
6. Does the write produce an audit entry when it is administrative or destructive?
7. Do the RLS policies agree with the API rule?
8. Is there a regression test for the forbidden case?
