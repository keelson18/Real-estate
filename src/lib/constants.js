// Centralised runtime constants — avoids magic strings scattered throughout the codebase.
// Keep all string literals here; import from this file everywhere else.

export const ROLES = {
  BUYER: 'buyer',
  OWNER: 'owner',
  ADMIN: 'admin',
}

export const PROPERTY_TYPES = ['house', 'apartment', 'land', 'shop', 'office']
export const TRANSACTION_TYPES = ['sale', 'rent']
export const PROPERTY_STATUSES = ['available', 'rented', 'sold']

export const NOTIFICATION_CHANNELS = ['sms', 'whatsapp']
export const NOTIFICATION_PREFS = ['sms', 'whatsapp', 'both']
export const NOTIFICATION_STATUSES = ['sent', 'failed', 'pending']

export const VIEWING_REQUEST_STATUSES = ['pending', 'accepted', 'rejected']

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
