-- ====================================================================
-- XPROPERTY SUPABASE SCHEMA & DATABASE SETUP
-- Target Database: Supabase PostgreSQL
-- ====================================================================

-- 0. Enable required extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.profiles (
  id text PRIMARY KEY,
  name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text DEFAULT '',
  role text NOT NULL DEFAULT 'buyer' CHECK (role IN ('buyer', 'owner', 'admin')),
  is_active boolean NOT NULL DEFAULT true,
  is_verified boolean NOT NULL DEFAULT false,
  email_verified boolean NOT NULL DEFAULT true,
  avatar_url text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public profiles read policy" ON public.profiles;
CREATE POLICY "Public profiles read policy" ON public.profiles FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public profiles insert policy" ON public.profiles;
CREATE POLICY "Public profiles insert policy" ON public.profiles FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public profiles update policy" ON public.profiles;
CREATE POLICY "Public profiles update policy" ON public.profiles FOR UPDATE USING (true);

-- 2. PROPERTIES TABLE
CREATE TABLE IF NOT EXISTS public.properties (
  id text PRIMARY KEY,
  owner_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  price numeric NOT NULL CHECK (price >= 0),
  transaction_type text NOT NULL CHECK (transaction_type IN ('sale', 'rent')),
  property_type text NOT NULL CHECK (property_type IN ('house', 'land', 'shop', 'office', 'apartment')),
  city text NOT NULL,
  area text NOT NULL DEFAULT '',
  size numeric,
  rooms integer,
  images text[] DEFAULT '{}',
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'pending', 'sold', 'rented')),
  is_verified boolean NOT NULL DEFAULT false,
  views_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public properties read policy" ON public.properties;
CREATE POLICY "Public properties read policy" ON public.properties FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public properties insert policy" ON public.properties;
CREATE POLICY "Public properties insert policy" ON public.properties FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public properties update policy" ON public.properties;
CREATE POLICY "Public properties update policy" ON public.properties FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Public properties delete policy" ON public.properties;
CREATE POLICY "Public properties delete policy" ON public.properties FOR DELETE USING (true);

-- 3. REVIEWS TABLE
CREATE TABLE IF NOT EXISTS public.reviews (
  id text PRIMARY KEY,
  seller_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reviewer_id text NOT NULL,
  property_id text REFERENCES public.properties(id) ON DELETE SET NULL,
  rating numeric NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment text NOT NULL DEFAULT '',
  is_verified_buyer boolean NOT NULL DEFAULT true,
  reviewer_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public reviews read policy" ON public.reviews;
CREATE POLICY "Public reviews read policy" ON public.reviews FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public reviews insert policy" ON public.reviews;
CREATE POLICY "Public reviews insert policy" ON public.reviews FOR INSERT WITH CHECK (true);

-- 4. VIEWING REQUESTS TABLE
CREATE TABLE IF NOT EXISTS public.viewing_requests (
  id text PRIMARY KEY,
  property_id text NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined', 'cancelled')),
  notes text DEFAULT '',
  requested_date text,
  time_slot text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.viewing_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public viewing requests read policy" ON public.viewing_requests;
CREATE POLICY "Public viewing requests read policy" ON public.viewing_requests FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public viewing requests insert policy" ON public.viewing_requests FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public viewing requests update policy" ON public.viewing_requests FOR UPDATE USING (true);

-- 5. MESSAGES TABLE
CREATE TABLE IF NOT EXISTS public.messages (
  id text PRIMARY KEY,
  sender_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  property_id text REFERENCES public.properties(id) ON DELETE SET NULL,
  content text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public messages read policy" ON public.messages;
CREATE POLICY "Public messages read policy" ON public.messages FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public messages insert policy" ON public.messages FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public messages update policy" ON public.messages FOR UPDATE USING (true);

-- 6. FAVORITES TABLE
CREATE TABLE IF NOT EXISTS public.favorites (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  property_id text NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public favorites read policy" ON public.favorites;
CREATE POLICY "Public favorites read policy" ON public.favorites FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public favorites insert policy" ON public.favorites FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public favorites delete policy" ON public.favorites FOR DELETE USING (true);

-- 7. PLATFORM SETTINGS TABLE
CREATE TABLE IF NOT EXISTS public.platform_settings (
  key text PRIMARY KEY,
  value text NOT NULL DEFAULT '',
  description text DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public settings read policy" ON public.platform_settings;
CREATE POLICY "Public settings read policy" ON public.platform_settings FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public settings update policy" ON public.platform_settings FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Public settings insert policy" ON public.platform_settings FOR INSERT WITH CHECK (true);

-- 8. NOTIFICATION LOGS TABLE
CREATE TABLE IF NOT EXISTS public.notification_logs (
  id text PRIMARY KEY,
  owner_id text,
  renter_id text,
  property_id text,
  trigger_type text NOT NULL,
  channel text NOT NULL DEFAULT 'in-app',
  message text NOT NULL,
  status text NOT NULL DEFAULT 'sent',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public notifications read policy" ON public.notification_logs;
CREATE POLICY "Public notifications read policy" ON public.notification_logs FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public notifications insert policy" ON public.notification_logs FOR INSERT WITH CHECK (true);

-- 9. AUDIT LOGS TABLE
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id text PRIMARY KEY,
  actor_id text,
  actor_email text,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text,
  target_label text,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public audit logs read policy" ON public.audit_logs;
CREATE POLICY "Public audit logs read policy" ON public.audit_logs FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public audit logs insert policy" ON public.audit_logs FOR INSERT WITH CHECK (true);

-- ====================================================================
-- SEED INITIAL DATA
-- ====================================================================

-- Seed Profiles
INSERT INTO public.profiles (id, name, email, phone, role, is_active, is_verified, email_verified)
VALUES
  ('usr-admin-01', 'Platform Administrator', 'admin@xproperty.com', '+1 555-0100', 'admin', true, true, true),
  ('usr-owner-01', 'Sarah Jenkins', 'sarah.jenkins@primeestate.com', '+1 555-0142', 'owner', true, true, true),
  ('usr-owner-02', 'David Sterling', 'david@sterlingprop.com', '+1 555-0198', 'owner', true, true, true),
  ('usr-buyer-01', 'Alex Morgan', 'alex.m@example.com', '+1 555-0187', 'buyer', true, true, true)
ON CONFLICT (id) DO NOTHING;

-- Seed Properties
INSERT INTO public.properties (id, owner_id, title, description, price, transaction_type, property_type, city, area, size, rooms, images, status, is_verified, views_count)
VALUES
  (
    'prop-01',
    'usr-owner-01',
    'Modern Sunset Villa with Infinity Pool',
    'Breathtaking 4-bedroom contemporary villa featuring floor-to-ceiling glass, smart home automation, custom Italian kitchen, private heated pool, and panoramic city/ocean views.',
    1250000,
    'sale',
    'house',
    'Los Angeles',
    'Beverly Hills',
    4200,
    4,
    ARRAY[
      'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80'
    ],
    'available',
    true,
    342
  ),
  (
    'prop-02',
    'usr-owner-01',
    'Luxury High-Rise Penthouse with Sky Terrace',
    'Designer corner penthouse featuring 12ft ceilings, wraparound private balcony, 24/7 concierge, private elevator access, and designer appliances throughout.',
    6800,
    'rent',
    'apartment',
    'New York',
    'Manhattan',
    2100,
    3,
    ARRAY[
      'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80'
    ],
    'available',
    true,
    512
  ),
  (
    'prop-03',
    'usr-owner-02',
    'Prime Tech Corridor Commercial Office Space',
    'Turn-key Grade-A creative workspace equipped with fiber internet, conference pods, modular workstations, kitchen lounge, and underground parking for 40 vehicles.',
    850000,
    'sale',
    'office',
    'San Francisco',
    'SoMa',
    5600,
    8,
    ARRAY[
      'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1200&q=80'
    ],
    'available',
    true,
    189
  ),
  (
    'prop-04',
    'usr-owner-02',
    'Boutique Corner Retail Shop & Showroom',
    'High-visibility retail storefront in a bustling arts district with polished concrete floors, 14ft exposed ceilings, loading bay, and heavy pedestrian foot traffic.',
    4200,
    'rent',
    'shop',
    'Miami',
    'Wynwood',
    1800,
    2,
    ARRAY[
      'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1472851294608-062f824d29cc?auto=format&fit=crop&w=1200&q=80'
    ],
    'available',
    true,
    275
  ),
  (
    'prop-05',
    'usr-owner-01',
    'Scenic Hillside Residential Development Parcel',
    'Expansive 2.5-acre hillside residential plot with approved zoning for luxury estate construction. Includes soil surveys, architectural concept plans, and utility easements.',
    475000,
    'sale',
    'land',
    'Austin',
    'Westlake Hills',
    108900,
    0,
    ARRAY[
      'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80'
    ],
    'available',
    true,
    198
  ),
  (
    'prop-06',
    'usr-owner-02',
    'Eco-Smart Waterfront Townhome with Marina Slip',
    'LEED-certified multi-level waterfront residence featuring solar roof arrays, Tesla Powerwall storage, private deep-water boat slip, and direct lagoon access.',
    920000,
    'sale',
    'house',
    'Seattle',
    'Lake Union',
    3100,
    3,
    ARRAY[
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80'
    ],
    'available',
    true,
    420
  )
ON CONFLICT (id) DO NOTHING;

-- Seed Platform Settings
INSERT INTO public.platform_settings (key, value, description)
VALUES
  ('maintenance_mode', 'false', 'Enable or disable platform maintenance mode'),
  ('allow_new_registrations', 'true', 'Permit new buyer and seller registrations'),
  ('auto_verify_listings', 'false', 'Automatically verify new listings without manual review'),
  ('featured_properties_limit', '6', 'Maximum number of featured properties displayed on homepage'),
  ('commission_rate', '2.5', 'Platform broker fee percentage on completed sales')
ON CONFLICT (key) DO NOTHING;
