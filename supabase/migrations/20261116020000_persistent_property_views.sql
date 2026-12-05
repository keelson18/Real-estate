ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS views_count integer NOT NULL DEFAULT 0 CHECK (views_count >= 0);

CREATE OR REPLACE FUNCTION public.increment_property_views(property_id uuid)
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.properties
  SET views_count = views_count + 1
  WHERE id = property_id
  RETURNING views_count;
$$;

REVOKE ALL ON FUNCTION public.increment_property_views(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_property_views(uuid) TO service_role;
