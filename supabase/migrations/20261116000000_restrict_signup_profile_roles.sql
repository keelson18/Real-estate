-- Prevent clients from assigning themselves the administrator role through
-- editable Supabase Auth user metadata during account creation.
-- Buyer and owner sign-up remain supported; admins must be assigned through
-- the server-side, administrator-authorized role management flow.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email, role, phone)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    CASE WHEN new.raw_user_meta_data->>'role' = 'owner' THEN 'owner' ELSE 'buyer' END,
    COALESCE(new.raw_user_meta_data->>'phone', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
