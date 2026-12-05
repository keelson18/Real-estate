CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email, role, phone)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data->>'name', pg_catalog.split_part(new.email, '@', 1)),
    new.email,
    CASE WHEN new.raw_user_meta_data->>'role' = 'owner' THEN 'owner' ELSE 'buyer' END,
    COALESCE(new.raw_user_meta_data->>'phone', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_active = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_admin() TO authenticated, service_role;

DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_self_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_self_or_admin" ON public.profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = id OR public.is_active_admin());

DROP POLICY IF EXISTS "admins_select_notification_logs" ON public.notification_logs;
DROP POLICY IF EXISTS "service_insert_notification_logs" ON public.notification_logs;
DROP POLICY IF EXISTS "service_update_notification_logs" ON public.notification_logs;
CREATE POLICY "admins_select_notification_logs" ON public.notification_logs
  FOR SELECT TO authenticated
  USING (public.is_active_admin());

DROP POLICY IF EXISTS "admins_select_audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "authenticated_insert_audit_logs" ON public.audit_logs;
CREATE POLICY "admins_select_audit_logs" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.is_active_admin());

DROP POLICY IF EXISTS "auth_select_reviews" ON public.reviews;
CREATE POLICY "admins_select_reviews" ON public.reviews
  FOR SELECT TO authenticated
  USING (public.is_active_admin());

DROP POLICY IF EXISTS "seller_select_scr" ON public.seller_contact_reveals;
DROP POLICY IF EXISTS "auth_insert_scr" ON public.seller_contact_reveals;
CREATE POLICY "participants_select_scr" ON public.seller_contact_reveals
  FOR SELECT TO authenticated
  USING (
    auth.uid() = seller_id
    OR auth.uid() = buyer_id
    OR public.is_active_admin()
  );
CREATE POLICY "buyers_insert_own_scr" ON public.seller_contact_reveals
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = buyer_id
    AND property_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.properties
      WHERE id = property_id
        AND owner_id = seller_id
    )
  );

DROP POLICY IF EXISTS "owners_select_own_views" ON public.property_views;
DROP POLICY IF EXISTS "insert_property_views" ON public.property_views;
CREATE POLICY "owners_select_own_views" ON public.property_views
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.properties
      WHERE id = property_id
        AND owner_id = auth.uid()
    )
    OR public.is_active_admin()
  );

DROP POLICY IF EXISTS "admins_all_platform_settings" ON public.platform_settings;
CREATE POLICY "admins_all_platform_settings" ON public.platform_settings
  FOR ALL TO authenticated
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

REVOKE INSERT, UPDATE, DELETE ON TABLE
  public.profiles,
  public.properties,
  public.messages,
  public.viewing_requests,
  public.favorites,
  public.notification_logs,
  public.reviews,
  public.seller_contact_reveals,
  public.property_views,
  public.audit_logs,
  public.platform_settings
FROM anon, authenticated;
