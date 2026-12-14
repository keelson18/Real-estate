-- Security hardening (audit 2026-12-14)

-- 1. seller_ratings view ran with owner privileges (bypassed RLS on reviews).
--    No client code reads this view, so invoker semantics cannot break anything.
CREATE OR REPLACE VIEW public.seller_ratings AS
SELECT reviewee_id AS seller_id,
       count(*)::integer AS review_count,
       round(avg(rating), 1) AS avg_rating
FROM reviews
GROUP BY reviewee_id;

ALTER VIEW public.seller_ratings SET (security_invoker = true);

-- 2. Trigger functions must not be callable as RPC endpoints.
--    Triggers fire regardless of EXECUTE privileges; these revocations only
--    close the direct /rest/v1/rpc/ path.
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_profile_email_from_auth() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.touch_updated_at() FROM PUBLIC, anon, authenticated;

-- 3. touch_updated_at had a mutable search_path (linter 0011).
ALTER FUNCTION public.touch_updated_at() SET search_path TO '';

-- 4. is_active_admin is a SECURITY DEFINER helper used inside RLS policies.
--    It should be callable by the roles the policies serve, not the raw public.
REVOKE EXECUTE ON FUNCTION public.is_active_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_admin() TO authenticated;
