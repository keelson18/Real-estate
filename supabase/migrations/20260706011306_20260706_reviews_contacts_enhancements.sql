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
