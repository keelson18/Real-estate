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
