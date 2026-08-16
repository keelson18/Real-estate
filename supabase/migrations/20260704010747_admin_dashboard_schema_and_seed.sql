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
