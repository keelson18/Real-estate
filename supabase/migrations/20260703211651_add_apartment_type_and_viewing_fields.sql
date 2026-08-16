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
