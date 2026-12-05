/*
# Ghana-first foundation

Aligns the database with the application role model, listing fields and
localization introduced in the Phase 1 code changes.

1. Roles
   - Expands profiles.role to: buyer, renter, owner, agent, agency, admin,
     super_admin.
   - Keeps sign-up role assignment server-controlled (only marketplace roles).
2. Agencies
   - Adds an agencies table so agency accounts and agent affiliation are real
     persisted relationships rather than free text.
3. Property localization
   - Adds region, GhanaPost GPS address, coordinates, area unit, bathrooms,
     amenities, rental frequency, currency and agency attribution.
   - Expands property_type, transaction_type and status to the supported sets.
4. Security
   - RLS enabled on agencies.
   - Administrator helper recognises super_admin.
   - Directory/account metadata columns are protected from self-service writes
     by the existing harden migration; this migration only broadens allowed
     values and adds server-side defaults.
*/

-- ─── 1. ROLE MODEL ───────────────────────────────────────────────────────────

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('buyer', 'renter', 'owner', 'agent', 'agency', 'admin', 'super_admin'));

-- ─── 2. AGENCIES ─────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.agencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE,
  description text NOT NULL DEFAULT '',
  logo_url text,
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  region text,
  gps_address text,
  is_verified boolean NOT NULL DEFAULT false,
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.agencies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "agencies_public_read" ON public.agencies;
CREATE POLICY "agencies_public_read" ON public.agencies
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "agencies_admin_write" ON public.agencies;
CREATE POLICY "agencies_admin_write" ON public.agencies
  FOR ALL TO authenticated
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

-- Profile affiliation and verification metadata.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS agency_id uuid REFERENCES public.agencies(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS region text,
  ADD COLUMN IF NOT EXISTS gps_address text,
  ADD COLUMN IF NOT EXISTS whatsapp text,
  ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS verified_at timestamptz;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_verification_status_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_verification_status_check
  CHECK (verification_status IN ('unverified', 'pending', 'verified', 'rejected'));

-- Notification preferences now describe channels the platform can actually use.
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_notification_pref_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_notification_pref_check
  CHECK (notification_pref IN ('in_app', 'email', 'sms', 'whatsapp', 'both'));

CREATE INDEX IF NOT EXISTS idx_profiles_agency_id ON public.profiles(agency_id);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- ─── 3. PROPERTY LOCALIZATION FIELDS ─────────────────────────────────────────

ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS region text,
  ADD COLUMN IF NOT EXISTS gps_address text,
  ADD COLUMN IF NOT EXISTS latitude double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision,
  ADD COLUMN IF NOT EXISTS area_unit text NOT NULL DEFAULT 'sqm',
  ADD COLUMN IF NOT EXISTS bathrooms integer,
  ADD COLUMN IF NOT EXISTS amenities text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS rental_frequency text,
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'GHS',
  ADD COLUMN IF NOT EXISTS agency_id uuid REFERENCES public.agencies(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS published_at timestamptz;

ALTER TABLE public.properties DROP CONSTRAINT IF EXISTS properties_transaction_type_check;
ALTER TABLE public.properties ADD CONSTRAINT properties_transaction_type_check
  CHECK (transaction_type IN ('sale', 'rent', 'lease', 'short_let'));

ALTER TABLE public.properties DROP CONSTRAINT IF EXISTS properties_property_type_check;
ALTER TABLE public.properties ADD CONSTRAINT properties_property_type_check
  CHECK (property_type IN ('house', 'apartment', 'land', 'shop', 'office', 'warehouse', 'commercial', 'mixed_use'));

ALTER TABLE public.properties DROP CONSTRAINT IF EXISTS properties_status_check;
ALTER TABLE public.properties ADD CONSTRAINT properties_status_check
  CHECK (status IN ('draft', 'pending', 'available', 'reserved', 'sold', 'rented', 'archived'));

ALTER TABLE public.properties DROP CONSTRAINT IF EXISTS properties_area_unit_check;
ALTER TABLE public.properties ADD CONSTRAINT properties_area_unit_check
  CHECK (area_unit IN ('sqm', 'sqft', 'acre', 'hectare'));

ALTER TABLE public.properties DROP CONSTRAINT IF EXISTS properties_rental_frequency_check;
ALTER TABLE public.properties ADD CONSTRAINT properties_rental_frequency_check
  CHECK (rental_frequency IS NULL OR rental_frequency IN ('daily', 'weekly', 'monthly', 'quarterly', 'semi_annual', 'annual'));

ALTER TABLE public.properties DROP CONSTRAINT IF EXISTS properties_latitude_check;
ALTER TABLE public.properties ADD CONSTRAINT properties_latitude_check
  CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90));

ALTER TABLE public.properties DROP CONSTRAINT IF EXISTS properties_longitude_check;
ALTER TABLE public.properties ADD CONSTRAINT properties_longitude_check
  CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180));

ALTER TABLE public.properties DROP CONSTRAINT IF EXISTS properties_bathrooms_check;
ALTER TABLE public.properties ADD CONSTRAINT properties_bathrooms_check
  CHECK (bathrooms IS NULL OR (bathrooms >= 0 AND bathrooms <= 50));

ALTER TABLE public.properties DROP CONSTRAINT IF EXISTS properties_currency_check;
ALTER TABLE public.properties ADD CONSTRAINT properties_currency_check
  CHECK (currency = ANY (ARRAY['GHS', 'USD', 'EUR', 'GBP', 'NGN']));

-- ─── 4. SEARCH / FILTER INDEXES ──────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_properties_region          ON public.properties(region);
CREATE INDEX IF NOT EXISTS idx_properties_rental_frequency ON public.properties(rental_frequency);
CREATE INDEX IF NOT EXISTS idx_properties_currency        ON public.properties(currency);
CREATE INDEX IF NOT EXISTS idx_properties_agency_id       ON public.properties(agency_id);
CREATE INDEX IF NOT EXISTS idx_properties_gps_address     ON public.properties(gps_address);
CREATE INDEX IF NOT EXISTS idx_properties_listing         ON public.properties(status, transaction_type, property_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_properties_location        ON public.properties(region, city, price);
CREATE INDEX IF NOT EXISTS idx_properties_amenities       ON public.properties USING gin (amenities);

-- ─── 4b. VIEWING + NOTIFICATION OPERATIONAL ENUMS ────────────────────────────
-- The application supports completed/cancelled viewings and queues in-app
-- notification intent. The original tables only allowed the narrower legacy
-- sets, which would reject valid writes in production.

ALTER TABLE public.viewing_requests
  ADD COLUMN IF NOT EXISTS time_slot text NOT NULL DEFAULT '14:00',
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.viewing_requests DROP CONSTRAINT IF EXISTS viewing_requests_status_check;
ALTER TABLE public.viewing_requests ADD CONSTRAINT viewing_requests_status_check
  CHECK (status IN ('pending', 'accepted', 'rejected', 'completed', 'cancelled'));

ALTER TABLE public.notification_logs
  ADD COLUMN IF NOT EXISTS provider text,
  ADD COLUMN IF NOT EXISTS error text;

-- Normalise legacy rows before tightening the new status set.
UPDATE public.notification_logs SET status = 'queued' WHERE status = 'pending';

ALTER TABLE public.notification_logs DROP CONSTRAINT IF EXISTS notification_logs_channel_check;
ALTER TABLE public.notification_logs ADD CONSTRAINT notification_logs_channel_check
  CHECK (channel IN ('sms', 'email', 'push', 'in_app', 'whatsapp'));

ALTER TABLE public.notification_logs DROP CONSTRAINT IF EXISTS notification_logs_status_check;
ALTER TABLE public.notification_logs ADD CONSTRAINT notification_logs_status_check
  CHECK (status IN ('queued', 'sent', 'delivered', 'failed', 'skipped'));

ALTER TABLE public.notification_logs ALTER COLUMN status SET DEFAULT 'queued';

ALTER TABLE public.notification_logs DROP CONSTRAINT IF EXISTS notification_logs_trigger_type_check;
ALTER TABLE public.notification_logs ADD CONSTRAINT notification_logs_trigger_type_check
  CHECK (trigger_type IN ('message', 'view_request', 'system'));

-- ─── 5. SERVER-CONTROLLED SIGN-UP ROLES ──────────────────────────────────────

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  requested_role text := new.raw_user_meta_data->>'role';
  resolved_role text;
BEGIN
  resolved_role := CASE
    WHEN requested_role IN ('buyer', 'renter', 'owner', 'agent') THEN requested_role
    ELSE 'buyer'
  END;

  INSERT INTO public.profiles (id, name, email, role, phone)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data->>'name', pg_catalog.split_part(new.email, '@', 1)),
    new.email,
    resolved_role,
    COALESCE(new.raw_user_meta_data->>'phone', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$;

-- Administrators include the super administrator role.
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
      AND role IN ('admin', 'super_admin')
      AND is_active = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_admin() TO authenticated, service_role;

-- ─── 6. UPDATED_AT MAINTENANCE ───────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  new.updated_at = now();
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS properties_touch_updated_at ON public.properties;
CREATE TRIGGER properties_touch_updated_at
  BEFORE UPDATE ON public.properties
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS agencies_touch_updated_at ON public.agencies;
CREATE TRIGGER agencies_touch_updated_at
  BEFORE UPDATE ON public.agencies
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS viewing_requests_touch_updated_at ON public.viewing_requests;
CREATE TRIGGER viewing_requests_touch_updated_at
  BEFORE UPDATE ON public.viewing_requests
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
