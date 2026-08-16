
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
