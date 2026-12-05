// Centralised runtime constants — avoids magic strings scattered throughout the codebase.
// Keep all string literals here; import from this file everywhere else.

export const ROLES = {
  BUYER: 'buyer',
  RENTER: 'renter',
  OWNER: 'owner',
  AGENT: 'agent',
  AGENCY: 'agency',
  ADMIN: 'admin',
  SUPER_ADMIN: 'super_admin',
}

/** Human-readable labels for each account role. */
export const ROLE_LABELS = {
  buyer: 'Buyer',
  renter: 'Renter',
  owner: 'Property Owner',
  agent: 'Agent',
  agency: 'Agency',
  admin: 'Administrator',
  super_admin: 'Super Administrator',
}

/** Roles a person may choose when signing up. Admin roles are assigned. */
export const SELF_SIGNUP_ROLES = ['buyer', 'renter', 'owner', 'agent']

/** Roles each administrative actor may assign. Super admins may assign any role. */
export const ASSIGNABLE_ROLES = {
  admin: ['buyer', 'renter', 'owner', 'agent', 'agency'],
  super_admin: Object.values(ROLES),
}

export function assignableRolesFor(actorRole) {
  return ASSIGNABLE_ROLES[actorRole] ?? []
}

/** Roles that can publish and manage listings. */
export const LISTING_ROLES = ['owner', 'agent', 'agency', 'admin', 'super_admin']

export const PROPERTY_TYPES = [
  'house',
  'apartment',
  'land',
  'shop',
  'office',
  'warehouse',
  'commercial',
  'mixed_use',
]

export const PROPERTY_TYPE_LABELS = {
  house: 'House',
  apartment: 'Apartment',
  land: 'Land',
  shop: 'Shop',
  office: 'Office',
  warehouse: 'Warehouse',
  commercial: 'Commercial',
  mixed_use: 'Mixed Use',
}

export const TRANSACTION_TYPES = ['sale', 'rent', 'lease', 'short_let']

export const TRANSACTION_TYPE_LABELS = {
  sale: 'For Sale',
  rent: 'For Rent',
  lease: 'For Lease',
  short_let: 'Short Let',
}

export const PROPERTY_STATUSES = ['draft', 'pending', 'available', 'reserved', 'sold', 'rented', 'archived']

export const STATUS_LABELS = {
  draft: 'Draft',
  pending: 'Pending review',
  available: 'Available',
  reserved: 'Reserved',
  sold: 'Sold',
  rented: 'Rented',
  archived: 'Archived',
}

export const RENTAL_FREQUENCIES = ['daily', 'weekly', 'monthly', 'quarterly', 'semi_annual', 'annual']

export const RENTAL_FREQUENCY_LABELS = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  semi_annual: 'Every 6 months',
  annual: 'Annually',
}

export const AREA_UNITS = ['sqm', 'sqft', 'acre', 'hectare']

export const AREA_UNIT_LABELS = {
  sqm: 'm²',
  sqft: 'ft²',
  acre: 'acres',
  hectare: 'ha',
}

export const CURRENCIES = ['GHS']
export const DEFAULT_CURRENCY = 'GHS'
export const DEFAULT_AREA_UNIT = 'sqm'

/** Ghana's 16 administrative regions (GhanaPost GPS region code + name). */
export const GHANA_REGIONS = [
  { code: 'GA', name: 'Greater Accra' },
  { code: 'AH', name: 'Ahafo' },
  { code: 'AS', name: 'Ashanti' },
  { code: 'BO', name: 'Bono' },
  { code: 'BE', name: 'Bono East' },
  { code: 'CE', name: 'Central' },
  { code: 'EA', name: 'Eastern' },
  { code: 'NE', name: 'North East' },
  { code: 'NO', name: 'Northern' },
  { code: 'OT', name: 'Oti' },
  { code: 'SA', name: 'Savannah' },
  { code: 'UE', name: 'Upper East' },
  { code: 'UW', name: 'Upper West' },
  { code: 'VO', name: 'Volta' },
  { code: 'WE', name: 'Western' },
  { code: 'WN', name: 'Western North' },
]

export const NOTIFICATION_CHANNELS = ['in_app', 'email', 'sms', 'whatsapp', 'push']
export const NOTIFICATION_PREFS = ['in_app', 'email', 'sms', 'whatsapp', 'both']
export const NOTIFICATION_STATUSES = ['queued', 'sent', 'delivered', 'failed', 'skipped']

export const VIEWING_REQUEST_STATUSES = ['pending', 'accepted', 'rejected', 'completed', 'cancelled']

export const PAGE_SIZES = [10, 25, 50, 100]
export const DEFAULT_PAGE_SIZE = 25

export const MAX_IMAGES_PER_LISTING = 10
export const MAX_IMAGE_SIZE_MB = 5

export const AUDIT_ACTIONS = {
  USER_SUSPEND:       'user.suspend',
  USER_RESTORE:       'user.restore',
  USER_ROLE_CHANGE:   'role.change',
  PROPERTY_VERIFY:    'property.verify',
  PROPERTY_UNVERIFY:  'property.unverify',
  PROPERTY_DELETE:    'property.delete',
  SETTING_UPDATE:     'setting.update',
}
