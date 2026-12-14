# Project memory

## Product intent & audience

- App with buyer/renter/owner/agent user roles plus admins; includes public seller-ratings display, profile management, admin screens, messaging.
- Backend: Supabase (database, auth, RLS policies, triggers/functions). Frontend: Vite + React.

## Brand personality & voice

- (Not yet inferred.)

## Visual design & UX direction

- (Not yet inferred; audit was backend-focused.)

## Decisions, constraints & rationale

- Security posture: role assignment is server-enforced; signup trigger whitelists new accounts to buyer/renter/owner/agent (self-registered admins impossible).
- Users cannot change their own role or email via profile updates; admin routes and role-change logic enforce permissions server-side, not just in the UI.
- Migration applied: `seller_ratings` view changed to respect row-level security (was `SECURITY DEFINER`-style bypass); it's unused by client code, so tightening was safe.
- Signup/account-sync helper functions restricted to run only as part of the signup flow (revoked direct API caller access).
- Timestamp-update trigger function locked down (search_path/config tightened).
- `is_active_admin` intentionally left callable by signed-in users: RLS policies call it on behalf of every querying user; revoking it would break access checks. Exposure minimal (only answers "am I admin?" about the caller). This is the only remaining linter warning, accepted deliberately.
- Admin screen access derives from DB state; demoted admins lose access at next session refresh (accepted behavior).
- Password/session handling follows best practice; no secrets stored in app code. Authentication is required for app usage — keep any auth secrets in secure storage, never in code or memory.

## Open questions & assumptions

- Product/brand/visual context not yet established (no design direction captured yet).
- `seller_ratings` view is currently unused — confirm whether it should be removed entirely or wired to a future ratings feature.
- Assumed Supabase linter warnings outside the fixed set are acceptable; revisit if new objects are added.