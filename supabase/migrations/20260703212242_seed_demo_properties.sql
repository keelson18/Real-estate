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
