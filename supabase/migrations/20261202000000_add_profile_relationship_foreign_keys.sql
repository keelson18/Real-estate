-- PostgREST needs direct foreign keys to expose nested profile relationships.
-- Existing rows already reference auth.users; create any missing matching
-- profile rows before adding the stricter profile relationships.
WITH referenced_users AS (
  SELECT owner_id AS user_id FROM public.properties
  UNION
  SELECT user_id FROM public.viewing_requests
)
INSERT INTO public.profiles (id, name, email, phone, role)
SELECT
  auth_user.id,
  COALESCE(
    NULLIF(auth_user.raw_user_meta_data ->> 'name', ''),
    NULLIF(pg_catalog.split_part(COALESCE(auth_user.email, ''), '@', 1), ''),
    'User'
  ),
  COALESCE(auth_user.email, ''),
  COALESCE(auth_user.raw_user_meta_data ->> 'phone', ''),
  CASE WHEN auth_user.raw_user_meta_data ->> 'role' = 'owner' THEN 'owner' ELSE 'buyer' END
FROM referenced_users
JOIN auth.users AS auth_user ON auth_user.id = referenced_users.user_id
LEFT JOIN public.profiles AS profile ON profile.id = auth_user.id
WHERE profile.id IS NULL
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conname = 'properties_owner_id_profiles_fkey'
      AND conrelid = 'public.properties'::regclass
  ) THEN
    ALTER TABLE public.properties
      ADD CONSTRAINT properties_owner_id_profiles_fkey
      FOREIGN KEY (owner_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conname = 'viewing_requests_user_id_profiles_fkey'
      AND conrelid = 'public.viewing_requests'::regclass
  ) THEN
    ALTER TABLE public.viewing_requests
      ADD CONSTRAINT viewing_requests_user_id_profiles_fkey
      FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
  END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';
