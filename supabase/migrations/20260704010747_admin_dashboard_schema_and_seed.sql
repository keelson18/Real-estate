-- Add profile metadata and admin dashboard tables without demo fixture data.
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
