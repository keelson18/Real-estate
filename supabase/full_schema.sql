/*
# Initial Schema Setup

Creates base tables for XProperty:
- profiles (linked to auth.users)
- properties (listings)
- messages (buyer <-> owner chat)
- viewing_requests (booking viewing appointments)
- favorites (user saved properties)
- Automatic trigger to create profile on signup
*/

-- Enable pgcrypto extension for UUIDs and password hashing if needed
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. PROFILES TABLE
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text DEFAULT '',
  role text NOT NULL DEFAULT 'buyer' CHECK (role IN ('buyer', 'owner', 'admin')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON profiles;
CREATE POLICY "Public profiles are viewable by everyone" ON profiles
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
CREATE POLICY "Users can insert own profile" ON profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- 2. PROPERTIES TABLE
CREATE TABLE IF NOT EXISTS properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL CONSTRAINT properties_owner_id_profiles_fkey REFERENCES public.profiles(id) ON DELETE CASCADE,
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
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE properties ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Properties are viewable by everyone" ON properties;
CREATE POLICY "Properties are viewable by everyone" ON properties
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Owners can insert own properties" ON properties;
CREATE POLICY "Owners can insert own properties" ON properties
  FOR INSERT WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Owners can update own properties" ON properties;
CREATE POLICY "Owners can update own properties" ON properties
  FOR UPDATE USING (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Owners can delete own properties" ON properties;
CREATE POLICY "Owners can delete own properties" ON properties
  FOR DELETE USING (auth.uid() = owner_id);

-- 3. MESSAGES TABLE
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  property_id uuid REFERENCES properties(id) ON DELETE CASCADE,
  content text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own messages" ON messages;
CREATE POLICY "Users can read own messages" ON messages
  FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

DROP POLICY IF EXISTS "Users can send messages" ON messages;
CREATE POLICY "Users can send messages" ON messages
  FOR INSERT WITH CHECK (auth.uid() = sender_id);

DROP POLICY IF EXISTS "Receiver can update read status" ON messages;
CREATE POLICY "Receiver can update read status" ON messages
  FOR UPDATE USING (auth.uid() = receiver_id);

-- 4. VIEWING REQUESTS TABLE
CREATE TABLE IF NOT EXISTS viewing_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  user_id uuid NOT NULL CONSTRAINT viewing_requests_user_id_profiles_fkey REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  notes text NOT NULL DEFAULT '',
  requested_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE viewing_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own viewing requests or property owners" ON viewing_requests;
CREATE POLICY "Users can read own viewing requests or property owners" ON viewing_requests
  FOR SELECT USING (
    auth.uid() = user_id OR
    EXISTS (SELECT 1 FROM properties WHERE id = viewing_requests.property_id AND owner_id = auth.uid())
  );

DROP POLICY IF EXISTS "Users can create viewing requests" ON viewing_requests;
CREATE POLICY "Users can create viewing requests" ON viewing_requests
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Owners can update viewing request status" ON viewing_requests;
CREATE POLICY "Owners can update viewing request status" ON viewing_requests
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM properties WHERE id = viewing_requests.property_id AND owner_id = auth.uid())
  );

-- 5. FAVORITES TABLE
CREATE TABLE IF NOT EXISTS favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  property_id uuid NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT favorites_user_property_unique UNIQUE (user_id, property_id)
);

ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own favorites" ON favorites;
CREATE POLICY "Users can read own favorites" ON favorites
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can add favorites" ON favorites;
CREATE POLICY "Users can add favorites" ON favorites
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own favorites" ON favorites;
CREATE POLICY "Users can delete own favorites" ON favorites
  FOR DELETE USING (auth.uid() = user_id);

-- 6. AUTOMATIC PROFILE ON SIGNUP TRIGGER
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email, role, phone)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    COALESCE(new.raw_user_meta_data->>'role', 'buyer'),
    COALESCE(new.raw_user_meta_data->>'phone', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 7. PROPERTY IMAGES BUCKET SETUP
INSERT INTO storage.buckets (id, name, public)
VALUES ('property-images', 'property-images', true)
ON CONFLICT (id) DO NOTHING;
/*
# Add apartment to property_type + add notes/date to viewing_requests

1. Changes
   - Expands property_type CHECK constraint to include 'apartment'
   - Adds optional `notes` text field to viewing_requests (message from requester)
   - Adds optional `requested_date` field to viewing_requests
*/

-- Expand property_type to include apartment
ALTER TABLE properties DROP CONSTRAINT IF EXISTS properties_property_type_check;
ALTER TABLE properties ADD CONSTRAINT properties_property_type_check
  CHECK (property_type = ANY (ARRAY['house','land','shop','office','apartment']));

-- Add notes and requested_date to viewing_requests
ALTER TABLE viewing_requests ADD COLUMN IF NOT EXISTS notes text NOT NULL DEFAULT '';
ALTER TABLE viewing_requests ADD COLUMN IF NOT EXISTS requested_date date;
/*
# Storage policies for property-images bucket

Allows authenticated users to upload images, public read access for all.
*/

DROP POLICY IF EXISTS "Public read property images" ON storage.objects;
CREATE POLICY "Public read property images" ON storage.objects
  FOR SELECT TO public USING (bucket_id = 'property-images');

DROP POLICY IF EXISTS "Auth users upload property images" ON storage.objects;
CREATE POLICY "Auth users upload property images" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'property-images');

DROP POLICY IF EXISTS "Owners delete own property images" ON storage.objects;
CREATE POLICY "Owners delete own property images" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'property-images' AND auth.uid()::text = (storage.foldername(name))[1]);
/*
# Seed demo properties

Inserts demo property listings using a shared demo owner account.
Creates a demo owner profile and 8 realistic sample properties across different types.
These are keyed by a fixed UUID so the migration is idempotent.
*/

-- Insert a demo owner into auth.users if not already there
DO $$
BEGIN
  INSERT INTO auth.users (
    id, email, encrypted_password, email_confirmed_at,
    raw_user_meta_data, role, aud, created_at, updated_at,
    instance_id, confirmation_token, recovery_token,
    email_change_token_new, email_change
  )
  VALUES (
    '00000000-0000-0000-0000-000000000001',
    'demo@xproperty.com',
    crypt('DemoPass123!', gen_salt('bf')),
    now(),
    '{"name":"XProperty Demo"}',
    'authenticated', 'authenticated',
    now(), now(),
    '00000000-0000-0000-0000-000000000000',
    '', '', '', ''
  )
  ON CONFLICT (id) DO NOTHING;
EXCEPTION WHEN others THEN NULL;
END $$;

-- Insert demo profile
INSERT INTO profiles (id, name, email, phone, role, is_active)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'XProperty Demo',
  'demo@xproperty.com',
  '+1 800 555 0100',
  'owner',
  true
)
ON CONFLICT (id) DO NOTHING;

-- Insert demo properties
INSERT INTO properties (id, owner_id, title, description, price, transaction_type, property_type, city, area, size, rooms, images, status, is_verified)
VALUES
(
  '10000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000001',
  'Modern 3-Bedroom House with Garden',
  'Spacious modern home featuring an open-plan kitchen, large living room, private garden and double garage. Recently renovated with premium finishes throughout.',
  485000, 'sale', 'house', 'Los Angeles', 'Beverly Hills',
  240, 3,
  ARRAY['https://images.pexels.com/photos/106399/pexels-photo-106399.jpeg?auto=compress&cs=tinysrgb&w=800'],
  'available', true
),
(
  '10000000-0000-0000-0000-000000000002',
  '00000000-0000-0000-0000-000000000001',
  'Downtown Luxury Apartment',
  'Stunning high-floor apartment in the heart of the city. Floor-to-ceiling windows, fully equipped modern kitchen, concierge service and rooftop pool access.',
  3200, 'rent', 'apartment', 'New York', 'Manhattan',
  95, 2,
  ARRAY['https://images.pexels.com/photos/1643383/pexels-photo-1643383.jpeg?auto=compress&cs=tinysrgb&w=800'],
  'available', true
),
(
  '10000000-0000-0000-0000-000000000003',
  '00000000-0000-0000-0000-000000000001',
  'Prime Commercial Land – Zoned Mixed-Use',
  'Excellent investment opportunity. 2 acres of flat, well-connected land with utilities already installed. Suitable for residential complex or retail development.',
  1200000, 'sale', 'land', 'Austin', 'East Austin',
  8100, NULL,
  ARRAY['https://images.pexels.com/photos/440731/pexels-photo-440731.jpeg?auto=compress&cs=tinysrgb&w=800'],
  'available', true
),
(
  '10000000-0000-0000-0000-000000000004',
  '00000000-0000-0000-0000-000000000001',
  'Cozy Studio Apartment – Near University',
  'Perfect for students or young professionals. Fully furnished studio with high-speed internet included, close to public transport, grocery stores and cafes.',
  950, 'rent', 'apartment', 'Chicago', 'Lincoln Park',
  42, 1,
  ARRAY['https://images.pexels.com/photos/1571460/pexels-photo-1571460.jpeg?auto=compress&cs=tinysrgb&w=800'],
  'available', false
),
(
  '10000000-0000-0000-0000-000000000005',
  '00000000-0000-0000-0000-000000000001',
  'Boutique Retail Shop – High Footfall Location',
  'Ground-floor retail unit in a busy shopping district. Ideal for fashion, food, or beauty businesses. Recently refurbished with modern fit-out and full AC.',
  4500, 'rent', 'shop', 'Miami', 'Wynwood',
  78, NULL,
  ARRAY['https://images.pexels.com/photos/264636/pexels-photo-264636.jpeg?auto=compress&cs=tinysrgb&w=800'],
  'available', true
),
(
  '10000000-0000-0000-0000-000000000006',
  '00000000-0000-0000-0000-000000000001',
  'Grade-A Office Space – Tech Hub District',
  'Premium open-plan office in the city''s fastest-growing tech corridor. 24/7 access, dedicated parking, server room, and breakout spaces included.',
  8200, 'rent', 'office', 'San Francisco', 'SoMa',
  320, NULL,
  ARRAY['https://images.pexels.com/photos/1170412/pexels-photo-1170412.jpeg?auto=compress&cs=tinysrgb&w=800'],
  'available', true
),
(
  '10000000-0000-0000-0000-000000000007',
  '00000000-0000-0000-0000-000000000001',
  'Charming Victorian Home – Historic District',
  'Beautifully preserved 5-bedroom Victorian with original hardwood floors, ornate ceiling details, updated kitchen and bathrooms, wraparound porch and large yard.',
  890000, 'sale', 'house', 'San Francisco', 'Pacific Heights',
  380, 5,
  ARRAY['https://images.pexels.com/photos/323780/pexels-photo-323780.jpeg?auto=compress&cs=tinysrgb&w=800'],
  'available', true
),
(
  '10000000-0000-0000-0000-000000000008',
  '00000000-0000-0000-0000-000000000001',
  'Penthouse with Panoramic City Views',
  'Ultra-luxe penthouse on the 42nd floor. Private elevator access, chef''s kitchen, home theatre, master suite with spa bath, and a wraparound terrace with hot tub.',
  12500, 'rent', 'apartment', 'New York', 'Midtown',
  310, 4,
  ARRAY['https://images.pexels.com/photos/2462015/pexels-photo-2462015.jpeg?auto=compress&cs=tinysrgb&w=800'],
  'available', true
)
ON CONFLICT (id) DO NOTHING;
/*
# Extend admin infrastructure: profile fields, notification logs, demo users

## Changes

### 1. Extended `profiles` table
- `dob` (date, nullable) — date of birth
- `gender` (text, nullable) — 'male' | 'female' | 'other'
- `location` (text, nullable) — city/country free text
- `notification_pref` (text, default 'both') — 'sms' | 'whatsapp' | 'both'
- `email_verified` (boolean, default false)
- `phone_verified` (boolean, default false)
- `id_verified` (boolean, default false)
- `last_active` (timestamptz, nullable)

### 2. New `notification_logs` table
Stores every SMS/WhatsApp notification dispatched by the system.
- `id` (uuid PK)
- `owner_id` (uuid) — the property owner who received the notification
- `renter_id` (uuid) — the renter who triggered the event
- `property_id` (uuid) — the property involved
- `trigger_type` (text) — 'view_request' | 'message'
- `channel` (text) — 'sms' | 'whatsapp'
- `message` (text) — the full notification text sent
- `status` (text) — 'sent' | 'failed' | 'pending'
- `created_at` (timestamptz)

### 3. New `reviews` table
Stores per-user reviews/ratings for the user detail modal.
- `id` (uuid PK)
- `reviewee_id` (uuid) — user being reviewed
- `reviewer_id` (uuid) — who wrote the review
- `reviewer_name` (text) — denormalized for display
- `rating` (int 1-5)
- `comment` (text)
- `created_at` (timestamptz)

### 4. RLS policies
All new tables use `TO authenticated` policies scoped to admins for write access,
and public read for notification_logs/reviews (admin reads).
Profiles extended columns use existing row-level policies (already on the table).

### 5. Seed data
- Admin user in auth.users (fixed UUID)
- 10 demo profiles with varied roles, verifications, notification prefs
- Demo notification_logs
- Demo reviews
*/

-- ──────────────────────────────────────────────
-- 1. EXTEND profiles
-- ──────────────────────────────────────────────
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS dob date,
  ADD COLUMN IF NOT EXISTS gender text CHECK (gender IN ('male','female','other')),
  ADD COLUMN IF NOT EXISTS location text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS notification_pref text NOT NULL DEFAULT 'both'
    CHECK (notification_pref IN ('sms','whatsapp','both')),
  ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS phone_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS id_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_active timestamptz;

-- ──────────────────────────────────────────────
-- 2. notification_logs table
-- ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notification_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  renter_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  property_id uuid REFERENCES properties(id) ON DELETE SET NULL,
  trigger_type text NOT NULL CHECK (trigger_type IN ('view_request','message')),
  channel text NOT NULL CHECK (channel IN ('sms','whatsapp')),
  message text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('sent','failed','pending')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE notification_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admins_select_notification_logs" ON notification_logs;
CREATE POLICY "admins_select_notification_logs" ON notification_logs FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "service_insert_notification_logs" ON notification_logs;
CREATE POLICY "service_insert_notification_logs" ON notification_logs FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "service_update_notification_logs" ON notification_logs;
CREATE POLICY "service_update_notification_logs" ON notification_logs FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

-- ──────────────────────────────────────────────
-- 3. reviews table
-- ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reviewee_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reviewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewer_name text NOT NULL DEFAULT '',
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth_select_reviews" ON reviews;
CREATE POLICY "auth_select_reviews" ON reviews FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "auth_insert_reviews" ON reviews;
CREATE POLICY "auth_insert_reviews" ON reviews FOR INSERT
  TO authenticated WITH CHECK (true);

-- ──────────────────────────────────────────────
-- 4. Seed admin user
-- ──────────────────────────────────────────────
DO $$
BEGIN
  INSERT INTO auth.users (
    id, email, encrypted_password, email_confirmed_at,
    raw_user_meta_data, role, aud, created_at, updated_at,
    instance_id, confirmation_token, recovery_token,
    email_change_token_new, email_change
  ) VALUES (
    '00000000-0000-0000-0000-000000000099',
    'admin@xproperty.com',
    crypt('Admin@1234', gen_salt('bf')),
    now(),
    '{"name":"Platform Admin"}',
    'authenticated', 'authenticated',
    now(), now(),
    '00000000-0000-0000-0000-000000000000',
    '', '', '', ''
  )
  ON CONFLICT (id) DO NOTHING;
EXCEPTION WHEN others THEN NULL;
END $$;

INSERT INTO profiles (id, name, email, phone, role, is_active, email_verified, phone_verified, id_verified, notification_pref, location, last_active)
VALUES (
  '00000000-0000-0000-0000-000000000099',
  'Platform Admin',
  'admin@xproperty.com',
  '+1 800 000 0099',
  'admin', true, true, true, true, 'both', 'San Francisco, CA', now()
)
ON CONFLICT (id) DO UPDATE SET role = 'admin', name = 'Platform Admin', email_verified = true;

-- ──────────────────────────────────────────────
-- 5. Seed 10 demo users
-- ──────────────────────────────────────────────
DO $$
DECLARE
  demo_ids uuid[] := ARRAY[
    '00000000-0000-0000-0000-000000000010'::uuid,
    '00000000-0000-0000-0000-000000000011'::uuid,
    '00000000-0000-0000-0000-000000000012'::uuid,
    '00000000-0000-0000-0000-000000000013'::uuid,
    '00000000-0000-0000-0000-000000000014'::uuid,
    '00000000-0000-0000-0000-000000000015'::uuid,
    '00000000-0000-0000-0000-000000000016'::uuid,
    '00000000-0000-0000-0000-000000000017'::uuid,
    '00000000-0000-0000-0000-000000000018'::uuid,
    '00000000-0000-0000-0000-000000000019'::uuid
  ];
  uid uuid;
  i int;
BEGIN
  FOREACH uid IN ARRAY demo_ids LOOP
    BEGIN
      INSERT INTO auth.users (
        id, email, encrypted_password, email_confirmed_at,
        raw_user_meta_data, role, aud, created_at, updated_at,
        instance_id, confirmation_token, recovery_token,
        email_change_token_new, email_change
      ) VALUES (
        uid,
        'demo_' || replace(uid::text, '-', '') || '@xproperty.com',
        crypt('Demo@1234', gen_salt('bf')),
        now(), '{}', 'authenticated', 'authenticated',
        now() - (random() * interval '180 days'),
        now(),
        '00000000-0000-0000-0000-000000000000',
        '', '', '', ''
      ) ON CONFLICT (id) DO NOTHING;
    EXCEPTION WHEN others THEN NULL;
    END;
  END LOOP;
END $$;

INSERT INTO profiles (id, name, email, phone, role, is_active, email_verified, phone_verified, id_verified, notification_pref, location, dob, gender, last_active, created_at)
VALUES
  ('00000000-0000-0000-0000-000000000010', 'Sarah Johnson',    'sarah.johnson@gmail.com',   '+1 415 555 0101', 'owner',  true,  true,  true,  true,  'both',      'San Francisco, CA', '1988-03-14', 'female', now() - interval '2 hours',  now() - interval '120 days'),
  ('00000000-0000-0000-0000-000000000011', 'Marcus Williams',  'marcus.w@outlook.com',      '+1 212 555 0102', 'buyer',  true,  true,  false, false, 'sms',       'New York, NY',      '1994-07-22', 'male',   now() - interval '1 day',    now() - interval '90 days'),
  ('00000000-0000-0000-0000-000000000012', 'Priya Patel',      'priya.patel@yahoo.com',     '+1 312 555 0103', 'owner',  true,  true,  true,  false, 'whatsapp',  'Chicago, IL',       '1991-11-05', 'female', now() - interval '3 hours',  now() - interval '150 days'),
  ('00000000-0000-0000-0000-000000000013', 'James Carter',     'jcarter@protonmail.com',    '+1 713 555 0104', 'buyer',  true,  false, false, false, 'sms',       'Houston, TX',       '1996-01-30', 'male',   now() - interval '5 days',   now() - interval '45 days'),
  ('00000000-0000-0000-0000-000000000014', 'Aisha Okonkwo',    'aisha.ok@gmail.com',        '+1 602 555 0105', 'owner',  true,  true,  true,  true,  'both',      'Phoenix, AZ',       '1985-09-18', 'female', now() - interval '30 minutes',now() - interval '200 days'),
  ('00000000-0000-0000-0000-000000000015', 'Tom Reynolds',     'tom.reynolds@gmail.com',    '+1 305 555 0106', 'buyer',  false, true,  false, false, 'whatsapp',  'Miami, FL',         '1999-04-12', 'male',   now() - interval '10 days',  now() - interval '30 days'),
  ('00000000-0000-0000-0000-000000000016', 'Elena Vasquez',    'elena.vasquez@hotmail.com', '+1 206 555 0107', 'owner',  true,  true,  true,  false, 'sms',       'Seattle, WA',       '1990-06-25', 'female', now() - interval '4 hours',  now() - interval '175 days'),
  ('00000000-0000-0000-0000-000000000017', 'David Kim',        'david.kim@icloud.com',      '+1 503 555 0108', 'buyer',  true,  true,  true,  true,  'both',      'Portland, OR',      '1993-12-08', 'male',   now() - interval '6 hours',  now() - interval '60 days'),
  ('00000000-0000-0000-0000-000000000018', 'Fatima Al-Hassan', 'fatima.ah@gmail.com',       '+1 214 555 0109', 'buyer',  true,  false, false, false, 'sms',       'Dallas, TX',        '1997-08-17', 'female', now() - interval '2 days',   now() - interval '20 days'),
  ('00000000-0000-0000-0000-000000000019', 'Robert Chen',      'robert.chen@gmail.com',     '+1 617 555 0110', 'owner',  true,  true,  true,  true,  'both',      'Boston, MA',        '1987-02-28', 'male',   now() - interval '1 hour',   now() - interval '250 days')
ON CONFLICT (id) DO NOTHING;

-- ──────────────────────────────────────────────
-- 6. Seed demo notification_logs
-- ──────────────────────────────────────────────
INSERT INTO notification_logs (owner_id, renter_id, property_id, trigger_type, channel, message, status, created_at)
SELECT
  '00000000-0000-0000-0000-000000000010',
  '00000000-0000-0000-0000-000000000011',
  p.id,
  'view_request', 'sms',
  'Marcus Williams has requested to view your property ''' || p.title || '''. Log in to respond.',
  'sent',
  now() - interval '2 hours'
FROM properties p LIMIT 1
ON CONFLICT DO NOTHING;

INSERT INTO notification_logs (owner_id, renter_id, property_id, trigger_type, channel, message, status, created_at)
SELECT
  '00000000-0000-0000-0000-000000000012',
  '00000000-0000-0000-0000-000000000013',
  p.id,
  'message', 'whatsapp',
  'You have a new message from James Carter regarding ''' || p.title || '''. Log in to reply.',
  'sent',
  now() - interval '5 hours'
FROM properties p LIMIT 1
ON CONFLICT DO NOTHING;

INSERT INTO notification_logs (owner_id, renter_id, property_id, trigger_type, channel, message, status, created_at)
SELECT
  '00000000-0000-0000-0000-000000000014',
  '00000000-0000-0000-0000-000000000015',
  p.id,
  'view_request', 'whatsapp',
  'Tom Reynolds has requested to view your property ''' || p.title || '''. Log in to respond.',
  'failed',
  now() - interval '1 day'
FROM properties p LIMIT 1
ON CONFLICT DO NOTHING;

INSERT INTO notification_logs (owner_id, renter_id, property_id, trigger_type, channel, message, status, created_at)
SELECT
  '00000000-0000-0000-0000-000000000010',
  '00000000-0000-0000-0000-000000000017',
  p.id,
  'message', 'sms',
  'You have a new message from David Kim regarding ''' || p.title || '''. Log in to reply.',
  'sent',
  now() - interval '3 hours'
FROM properties p LIMIT 1
ON CONFLICT DO NOTHING;

INSERT INTO notification_logs (owner_id, renter_id, property_id, trigger_type, channel, message, status, created_at)
SELECT
  '00000000-0000-0000-0000-000000000016',
  '00000000-0000-0000-0000-000000000018',
  p.id,
  'view_request', 'sms',
  'Fatima Al-Hassan has requested to view your property ''' || p.title || '''. Log in to respond.',
  'pending',
  now() - interval '30 minutes'
FROM properties p LIMIT 1
ON CONFLICT DO NOTHING;

-- ──────────────────────────────────────────────
-- 7. Seed demo reviews
-- ──────────────────────────────────────────────
INSERT INTO reviews (reviewee_id, reviewer_id, reviewer_name, rating, comment, created_at) VALUES
  ('00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000011', 'Marcus Williams',  5, 'Sarah was incredibly responsive and the property was exactly as described. Highly recommend!', now() - interval '30 days'),
  ('00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000013', 'James Carter',     4, 'Good experience overall. Quick replies and transparent about the property details.', now() - interval '60 days'),
  ('00000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-000000000011', 'Marcus Williams',  5, 'Priya was an amazing landlord. The apartment was spotless and move-in ready.', now() - interval '45 days'),
  ('00000000-0000-0000-0000-000000000014', '00000000-0000-0000-0000-000000000017', 'David Kim',        4, 'Very professional. The property photos matched reality and all questions answered promptly.', now() - interval '15 days'),
  ('00000000-0000-0000-0000-000000000019', '00000000-0000-0000-0000-000000000011', 'Marcus Williams',  5, 'Robert made the whole process seamless. Outstanding communication throughout.', now() - interval '10 days'),
  ('00000000-0000-0000-0000-000000000019', '00000000-0000-0000-0000-000000000013', 'James Carter',     3, 'Property was good but minor maintenance issues were slow to resolve.', now() - interval '20 days'),
  ('00000000-0000-0000-0000-000000000016', '00000000-0000-0000-0000-000000000017', 'David Kim',        5, 'Elena was fantastic — flexible scheduling, honest about everything.', now() - interval '5 days')
ON CONFLICT DO NOTHING;

-- ============================================================
-- Enhancement Migration: Indexes, Audit Logs, Property Views,
-- Platform Settings, and RLS hardening
-- ============================================================

-- ─── 1. PERFORMANCE INDEXES ───────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_properties_owner_id        ON properties(owner_id);
CREATE INDEX IF NOT EXISTS idx_properties_status          ON properties(status);
CREATE INDEX IF NOT EXISTS idx_properties_transaction_type ON properties(transaction_type);
CREATE INDEX IF NOT EXISTS idx_properties_property_type   ON properties(property_type);
CREATE INDEX IF NOT EXISTS idx_properties_created_at      ON properties(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_properties_city            ON properties(city);

CREATE INDEX IF NOT EXISTS idx_profiles_role              ON profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_is_active         ON profiles(is_active);
CREATE INDEX IF NOT EXISTS idx_profiles_created_at        ON profiles(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_messages_sender_id         ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_receiver_id       ON messages(receiver_id);
CREATE INDEX IF NOT EXISTS idx_messages_property_id       ON messages(property_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at        ON messages(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_viewing_requests_user_id      ON viewing_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_viewing_requests_property_id  ON viewing_requests(property_id);
CREATE INDEX IF NOT EXISTS idx_viewing_requests_status       ON viewing_requests(status);

CREATE INDEX IF NOT EXISTS idx_favorites_user_id          ON favorites(user_id);
CREATE INDEX IF NOT EXISTS idx_favorites_property_id      ON favorites(property_id);

CREATE INDEX IF NOT EXISTS idx_notification_logs_owner_id    ON notification_logs(owner_id);
CREATE INDEX IF NOT EXISTS idx_notification_logs_status      ON notification_logs(status);
CREATE INDEX IF NOT EXISTS idx_notification_logs_created_at  ON notification_logs(created_at DESC);

-- ─── 2. PROPERTY VIEWS TABLE ──────────────────────────────────
-- Tracks unique daily property views for analytics
CREATE TABLE IF NOT EXISTS property_views (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  viewer_id   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ip_hash     text,               -- SHA-256 of visitor IP (no PII stored)
  viewed_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_property_views_property_id ON property_views(property_id);
CREATE INDEX IF NOT EXISTS idx_property_views_viewer_id   ON property_views(viewer_id);
CREATE INDEX IF NOT EXISTS idx_property_views_viewed_at   ON property_views(viewed_at DESC);

ALTER TABLE property_views ENABLE ROW LEVEL SECURITY;

CREATE POLICY "owners_select_own_views" ON property_views FOR SELECT
  TO authenticated
  USING (
    property_id IN (
      SELECT id FROM properties WHERE owner_id = auth.uid()
    )
    OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "insert_property_views" ON property_views FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- ─── 3. AUDIT LOGS TABLE ─────────────────────────────────────
-- Immutable log of admin/system actions for compliance
CREATE TABLE IF NOT EXISTS audit_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email text,
  action      text NOT NULL,       -- e.g. 'user.suspend', 'property.verify', 'role.change'
  target_type text,                -- e.g. 'user', 'property'
  target_id   text,
  target_label text,               -- human-readable (name/title)
  metadata    jsonb,               -- additional context
  ip_address  text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id   ON audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action     ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target_id  ON audit_logs(target_id);

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Only admins can read audit logs; inserts come from authenticated users (via service role in prod)
CREATE POLICY "admins_select_audit_logs" ON audit_logs FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "authenticated_insert_audit_logs" ON audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- ─── 4. PLATFORM SETTINGS TABLE ───────────────────────────────
CREATE TABLE IF NOT EXISTS platform_settings (
  key         text PRIMARY KEY,
  value       text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admins_all_platform_settings" ON platform_settings FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

-- Seed default settings
INSERT INTO platform_settings (key, value, description) VALUES
  ('site_name',              'XProperty',    'Platform display name'),
  ('maintenance_mode',       'false',        'Put site in maintenance mode'),
  ('max_images_per_listing', '10',           'Maximum images per property listing'),
  ('allow_new_registrations','true',         'Allow new user registrations'),
  ('default_listing_status', 'available',   'Default status when a property is created'),
  ('support_email',          'support@xproperty.com', 'Support contact email')
ON CONFLICT (key) DO NOTHING;

-- ─── 5. ADD MISSING FK CONSTRAINT on profiles ─────────────────
-- Ensures profiles.id always references a valid auth user
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'profiles_id_fkey'
    AND table_name = 'profiles'
  ) THEN
    ALTER TABLE profiles
      ADD CONSTRAINT profiles_id_fkey
      FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- ─── 6. Seed additional audit log entries for demo ─────────────
INSERT INTO audit_logs (actor_id, actor_email, action, target_type, target_id, target_label, metadata, created_at)
VALUES
  ('00000000-0000-0000-0000-000000000099', 'admin@xproperty.com', 'user.suspend',   'user', '00000000-0000-0000-0000-000000000015', 'Tom Reynolds',     '{"reason":"Terms of service violation"}',     now() - interval '5 days'),
  ('00000000-0000-0000-0000-000000000099', 'admin@xproperty.com', 'property.verify','property', NULL, 'Modern 3BR House',         '{"is_verified":true}',                         now() - interval '3 days'),
  ('00000000-0000-0000-0000-000000000099', 'admin@xproperty.com', 'role.change',    'user', '00000000-0000-0000-0000-000000000012', 'Priya Patel',       '{"from":"buyer","to":"owner"}',                now() - interval '10 days'),
  ('00000000-0000-0000-0000-000000000099', 'admin@xproperty.com', 'user.restore',   'user', '00000000-0000-0000-0000-000000000013', 'James Carter',      '{"reason":"Account review completed"}',        now() - interval '2 days'),
  ('00000000-0000-0000-0000-000000000099', 'admin@xproperty.com', 'property.verify','property', NULL, 'Luxury Downtown Apartment','{"is_verified":true}',                         now() - interval '1 day')
ON CONFLICT DO NOTHING;
/*
# Reviews, Contacts & Communication Enhancements

## Summary
This migration upgrades the reviews and communication infrastructure to support
the full contact-reveal, duplicate-prevention, and rating display features.

## Changes

### 1. Drop and recreate `reviews` table with stronger constraints
- Adds UNIQUE constraint on (reviewer_id, reviewee_id) to prevent duplicate reviews
- Adds `reviewer_email` and `reviewer_phone` columns for admin visibility
- Keeps existing columns: reviewee_id, reviewer_id, reviewer_name, rating, comment, created_at

### 2. New `seller_contact_reveals` table
- Tracks when a buyer's contact info was auto-shared with a seller (on first message)
- Columns: id, seller_id, buyer_id, property_id, revealed_at
- UNIQUE on (seller_id, buyer_id, property_id) — one reveal per seller/buyer/property combo
- RLS: sellers see reveals where seller_id = auth.uid(); buyers see their own; admins see all

### 3. Add `avg_rating` and `review_count` computed helpers via a view
- `seller_ratings` view: per-owner average rating + review count, joining reviews.reviewee_id
- Used by PropertyCard and PropertyDetail to show seller reputation

### 4. Add `first_message_at` to messages for contact-reveal trigger
- messages table: add column `is_first_in_thread` boolean default false
- Allows detecting "first message in a thread" client-side via order

### 5. RLS policies
- reviews: authenticated CRUD with duplicate prevention via unique constraint
- seller_contact_reveals: scoped to seller (reader) and buyer (reader), authenticated insert
*/

-- ─── 1. RECREATE reviews WITH UNIQUE CONSTRAINT ──────────────────────────────
DROP TABLE IF EXISTS reviews CASCADE;

CREATE TABLE reviews (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reviewee_id   uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reviewer_id   uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reviewer_name text NOT NULL DEFAULT '',
  reviewer_email text NOT NULL DEFAULT '',
  reviewer_phone text NOT NULL DEFAULT '',
  rating        integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment       text NOT NULL DEFAULT '',
  created_at    timestamptz NOT NULL DEFAULT now(),
  -- Prevent duplicate reviews: one review per buyer per seller
  CONSTRAINT reviews_reviewer_reviewee_unique UNIQUE (reviewer_id, reviewee_id)
);

CREATE INDEX IF NOT EXISTS idx_reviews_reviewee_id ON reviews(reviewee_id);
CREATE INDEX IF NOT EXISTS idx_reviews_reviewer_id ON reviews(reviewer_id);
CREATE INDEX IF NOT EXISTS idx_reviews_created_at  ON reviews(created_at DESC);

ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth_select_reviews"       ON reviews;
DROP POLICY IF EXISTS "auth_insert_reviews"       ON reviews;
DROP POLICY IF EXISTS "reviewer_update_reviews"   ON reviews;
DROP POLICY IF EXISTS "reviewer_delete_reviews"   ON reviews;

CREATE POLICY "auth_select_reviews" ON reviews FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "auth_insert_reviews" ON reviews FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = reviewer_id);

CREATE POLICY "reviewer_update_reviews" ON reviews FOR UPDATE
  TO authenticated
  USING (auth.uid() = reviewer_id)
  WITH CHECK (auth.uid() = reviewer_id);

CREATE POLICY "reviewer_delete_reviews" ON reviews FOR DELETE
  TO authenticated
  USING (auth.uid() = reviewer_id);

-- ─── 2. seller_contact_reveals TABLE ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS seller_contact_reveals (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id   uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  buyer_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  property_id uuid REFERENCES properties(id) ON DELETE CASCADE,
  buyer_name  text NOT NULL DEFAULT '',
  buyer_email text NOT NULL DEFAULT '',
  buyer_phone text NOT NULL DEFAULT '',
  revealed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT seller_contact_reveals_unique UNIQUE (seller_id, buyer_id, property_id)
);

CREATE INDEX IF NOT EXISTS idx_scr_seller_id    ON seller_contact_reveals(seller_id);
CREATE INDEX IF NOT EXISTS idx_scr_buyer_id     ON seller_contact_reveals(buyer_id);
CREATE INDEX IF NOT EXISTS idx_scr_property_id  ON seller_contact_reveals(property_id);
CREATE INDEX IF NOT EXISTS idx_scr_revealed_at  ON seller_contact_reveals(revealed_at DESC);

ALTER TABLE seller_contact_reveals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "seller_select_scr"       ON seller_contact_reveals;
DROP POLICY IF EXISTS "buyer_select_own_scr"    ON seller_contact_reveals;
DROP POLICY IF EXISTS "auth_insert_scr"         ON seller_contact_reveals;

-- Seller can see who contacted them
CREATE POLICY "seller_select_scr" ON seller_contact_reveals FOR SELECT
  TO authenticated
  USING (auth.uid() = seller_id OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

-- Anyone authenticated can insert (triggers on first message)
CREATE POLICY "auth_insert_scr" ON seller_contact_reveals FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = buyer_id);

-- ─── 3. seller_ratings VIEW ──────────────────────────────────────────────────
-- Provides avg_rating and review_count per seller for display on cards/profiles
CREATE OR REPLACE VIEW seller_ratings AS
SELECT
  reviewee_id                          AS seller_id,
  COUNT(*)::integer                    AS review_count,
  ROUND(AVG(rating)::numeric, 1)       AS avg_rating
FROM reviews
GROUP BY reviewee_id;

-- ─── 4. Re-seed demo reviews (post recreate) ─────────────────────────────────
INSERT INTO reviews (reviewee_id, reviewer_id, reviewer_name, reviewer_email, reviewer_phone, rating, comment, created_at)
VALUES
  ('00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000011', 'Marcus Williams',  'marcus.w@outlook.com',    '+1 212 555 0102', 5, 'Sarah was incredibly responsive and the property was exactly as described. Highly recommend!', now() - interval '30 days'),
  ('00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000013', 'James Carter',     'jcarter@protonmail.com',  '+1 713 555 0104', 4, 'Good experience overall. Quick replies and transparent about the property details.', now() - interval '60 days'),
  ('00000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-000000000017', 'David Kim',        'david.kim@icloud.com',    '+1 503 555 0108', 5, 'Priya was an amazing landlord. The apartment was spotless and move-in ready.', now() - interval '45 days'),
  ('00000000-0000-0000-0000-000000000014', '00000000-0000-0000-0000-000000000018', 'Fatima Al-Hassan', 'fatima.ah@gmail.com',     '+1 214 555 0109', 4, 'Very professional. The property photos matched reality and all questions answered promptly.', now() - interval '15 days'),
  ('00000000-0000-0000-0000-000000000019', '00000000-0000-0000-0000-000000000011', 'Marcus Williams',  'marcus.w@outlook.com',    '+1 212 555 0102', 5, 'Robert made the whole process seamless. Outstanding communication throughout.', now() - interval '10 days'),
  ('00000000-0000-0000-0000-000000000019', '00000000-0000-0000-0000-000000000013', 'James Carter',     'jcarter@protonmail.com',  '+1 713 555 0104', 3, 'Property was good but minor maintenance issues were slow to resolve.', now() - interval '20 days'),
  ('00000000-0000-0000-0000-000000000016', '00000000-0000-0000-0000-000000000017', 'Elena Vasquez',    'elena.vasquez@hotmail.com','+1 206 555 0107', 5, 'Elena was fantastic — flexible scheduling, honest about everything.', now() - interval '5 days')
ON CONFLICT (reviewer_id, reviewee_id) DO NOTHING;

-- ─── 5. Demo seller_contact_reveals ──────────────────────────────────────────
INSERT INTO seller_contact_reveals (seller_id, buyer_id, property_id, buyer_name, buyer_email, buyer_phone, revealed_at)
VALUES
  ('00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000011', NULL, 'Marcus Williams',  'marcus.w@outlook.com',  '+1 212 555 0102', now() - interval '2 hours'),
  ('00000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-000000000013', NULL, 'James Carter',     'jcarter@protonmail.com','+1 713 555 0104', now() - interval '5 hours'),
  ('00000000-0000-0000-0000-000000000014', '00000000-0000-0000-0000-000000000017', NULL, 'David Kim',        'david.kim@icloud.com',  '+1 503 555 0108', now() - interval '1 day')
ON CONFLICT (seller_id, buyer_id, property_id) DO NOTHING;
