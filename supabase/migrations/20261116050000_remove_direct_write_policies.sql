DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

DROP POLICY IF EXISTS "Owners can insert own properties" ON public.properties;
DROP POLICY IF EXISTS "Owners can update own properties" ON public.properties;
DROP POLICY IF EXISTS "Owners can delete own properties" ON public.properties;

DROP POLICY IF EXISTS "Users can send messages" ON public.messages;
DROP POLICY IF EXISTS "Receiver can update read status" ON public.messages;

DROP POLICY IF EXISTS "Users can create viewing requests" ON public.viewing_requests;
DROP POLICY IF EXISTS "Owners can update viewing request status" ON public.viewing_requests;

DROP POLICY IF EXISTS "Users can add favorites" ON public.favorites;
DROP POLICY IF EXISTS "Users can delete own favorites" ON public.favorites;

DROP POLICY IF EXISTS "auth_insert_reviews" ON public.reviews;
DROP POLICY IF EXISTS "reviewer_update_reviews" ON public.reviews;
DROP POLICY IF EXISTS "reviewer_delete_reviews" ON public.reviews;

DROP POLICY IF EXISTS "buyers_insert_own_scr" ON public.seller_contact_reveals;

DROP POLICY IF EXISTS "admins_all_platform_settings" ON public.platform_settings;
DROP POLICY IF EXISTS "admins_select_platform_settings" ON public.platform_settings;
CREATE POLICY "admins_select_platform_settings" ON public.platform_settings
  FOR SELECT TO authenticated
  USING (public.is_active_admin());
