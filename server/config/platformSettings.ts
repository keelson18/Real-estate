export type SettingType = 'boolean' | 'number' | 'select'

export type SettingCategory = 'listings' | 'localization' | 'notifications' | 'billing' | 'contacts'

export interface SettingOption {
  value: string
  label: string
}

export interface PlatformSettingDefinition {
  key: string
  label: string
  description: string
  /** How the value affects the running application (shown verbatim to admins). */
  effect: string
  type: SettingType
  category: SettingCategory
  defaultValue: boolean | number | string
  options?: SettingOption[]
  min?: number
  max?: number
  unit?: string
}

export const SETTING_CATEGORY_LABELS: Record<SettingCategory, string> = {
  listings: 'Listings',
  localization: 'Localization',
  notifications: 'Notifications',
  billing: 'Billing reference',
  contacts: 'Buyer contacts',
}

/**
 * Single source of truth for platform settings: metadata, defaults and the
 * validation rules enforced by the logic tier.
 */
export const PLATFORM_SETTING_DEFINITIONS: PlatformSettingDefinition[] = [
  {
    key: 'auto_verify_listings',
    label: 'Auto-verify new listings',
    description: 'Mark newly created listings as verified instead of waiting for manual review.',
    effect: 'Applied immediately when a listing is created.',
    type: 'boolean',
    category: 'listings',
    defaultValue: false,
  },
  {
    key: 'max_images_per_listing',
    label: 'Maximum images per listing',
    description: 'Upper limit of images stored on a single listing.',
    effect: 'Extra images are discarded when a listing is created or updated.',
    type: 'number',
    category: 'listings',
    defaultValue: 12,
    min: 1,
    max: 50,
  },
  {
    key: 'default_currency',
    label: 'Default currency',
    description: 'Currency applied to new listings when the client does not specify one.',
    effect: 'Stored on new listings and used by the Ghana-first reference data.',
    type: 'select',
    category: 'localization',
    defaultValue: 'GHS',
    options: [{ value: 'GHS', label: 'Ghanaian cedi (GHS)' }],
  },
  {
    key: 'default_area_unit',
    label: 'Default area unit',
    description: 'Unit used to interpret listing size when the client does not specify one.',
    effect: 'Stored on new listings. Supported: sqm, sqft, acre, hectare.',
    type: 'select',
    category: 'localization',
    defaultValue: 'sqm',
    options: [
      { value: 'sqm', label: 'Square metres' },
      { value: 'sqft', label: 'Square feet' },
      { value: 'acre', label: 'Acres' },
      { value: 'hectare', label: 'Hectares' },
    ],
  },
  {
    key: 'in_app_notifications_enabled',
    label: 'In-app notifications',
    description: 'Record an in-app notification when a message or viewing request is created.',
    effect: 'Creates a queued in-app notification entry. No external provider is contacted.',
    type: 'boolean',
    category: 'notifications',
    defaultValue: true,
  },
  {
    // Retained for backwards compatibility with existing deployments. The value
    // now controls in-app notification logging; no SMS provider is configured.
    key: 'sms_notifications_enabled',
    label: 'Legacy SMS notification flag',
    description: 'Deprecated alias for in-app notification logging. No SMS is sent.',
    effect: 'Applied only when no in-app notification setting is stored.',
    type: 'boolean',
    category: 'notifications',
    defaultValue: true,
  },
  {
    key: 'featured_listing_fee',
    label: 'Featured listing fee',
    description: 'Reference price for 30-day featured placement in the local currency.',
    effect: 'Reference value only — this application does not charge or collect fees.',
    type: 'number',
    category: 'billing',
    defaultValue: 0,
    min: 0,
    max: 100000,
    unit: 'GHS',
  },
  {
    key: 'contact_reveal_mode',
    label: 'Buyer contact visibility',
    description: 'Preferred rule for when sellers may see buyer contact details.',
    effect:
      'Stored preference only — messaging currently shares contact details through the in-app messaging flow.',
    type: 'select',
    category: 'contacts',
    defaultValue: 'on_first_message',
    options: [
      { value: 'on_first_message', label: 'After the first message' },
      { value: 'on_request', label: 'Only after the seller accepts a viewing' },
    ],
  },
]

export function getSettingDefinition(key: string): PlatformSettingDefinition | undefined {
  return PLATFORM_SETTING_DEFINITIONS.find((definition) => definition.key === key)
}

export interface SettingValidationResult {
  ok: boolean
  value?: boolean | number | string
  error?: string
}

/** Validates and normalises an incoming setting value against its definition. */
export function validateSettingValue(key: string, rawValue: unknown): SettingValidationResult {
  const definition = getSettingDefinition(key)
  if (!definition) {
    return { ok: false, error: `Unknown platform setting "${key}".` }
  }

  switch (definition.type) {
    case 'boolean': {
      if (typeof rawValue === 'boolean') return { ok: true, value: rawValue }
      if (rawValue === 'true') return { ok: true, value: true }
      if (rawValue === 'false') return { ok: true, value: false }
      return { ok: false, error: 'This setting must be true or false.' }
    }
    case 'number': {
      const parsed = typeof rawValue === 'number' ? rawValue : Number(rawValue)
      if (typeof rawValue === 'boolean' || rawValue === '' || !Number.isFinite(parsed)) {
        return { ok: false, error: 'This setting must be a number.' }
      }
      if (definition.min !== undefined && parsed < definition.min) {
        return { ok: false, error: `Value must be at least ${definition.min}.` }
      }
      if (definition.max !== undefined && parsed > definition.max) {
        return { ok: false, error: `Value must be at most ${definition.max}.` }
      }
      return { ok: true, value: parsed }
    }
    case 'select': {
      const allowed = (definition.options ?? []).map((option) => option.value)
      if (typeof rawValue !== 'string' || !allowed.includes(rawValue)) {
        return { ok: false, error: `Value must be one of: ${allowed.join(', ')}.` }
      }
      return { ok: true, value: rawValue }
    }
    default:
      return { ok: false, error: 'Unsupported setting type.' }
  }
}
