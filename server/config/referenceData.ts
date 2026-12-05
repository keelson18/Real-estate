/**
 * Ghana-first reference data with configurable defaults.
 *
 * The platform is designed for Ghana but is not hard-coded to a single market:
 * currencies, units and the enabled property categories are read from this
 * module (and can be overridden with environment variables where noted). The
 * public `/api/config/reference` endpoint exposes the same data so the browser
 * renders choices from the server rather than duplicating magic strings.
 */

export const DEFAULT_CURRENCY = 'GHS'
export const DEFAULT_AREA_UNIT = 'sqm'

export const PROPERTY_TYPES = [
  'house',
  'apartment',
  'land',
  'shop',
  'office',
  'warehouse',
  'commercial',
  'mixed_use',
] as const

export const TRANSACTION_TYPES = ['sale', 'rent', 'lease', 'short_let'] as const

export const PROPERTY_STATUSES = [
  'draft',
  'pending',
  'available',
  'reserved',
  'sold',
  'rented',
  'archived',
] as const

export const RENTAL_FREQUENCIES = [
  'daily',
  'weekly',
  'monthly',
  'quarterly',
  'semi_annual',
  'annual',
] as const

export const AREA_UNITS = ['sqm', 'sqft', 'acre', 'hectare'] as const

export const AMENITIES = [
  'air_conditioning',
  'backup_generator',
  'borehole',
  'car_park',
  'cctv',
  'fenced_compound',
  'furnished',
  'gated_community',
  'gym',
  'internet',
  'pool',
  'security',
  'solar_power',
  'water_tank',
] as const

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
] as const

/** Popular starter cities per region. Listings may use any city text. */
export const POPULAR_CITIES = [
  'Accra',
  'Tema',
  'Madina',
  'East Legon',
  'Kasoa',
  'Kumasi',
  'Obuasi',
  'Ejisu',
  'Takoradi',
  'Tarkwa',
  'Cape Coast',
  'Winneba',
  'Tamale',
  'Bolgatanga',
  'Wa',
  'Ho',
  'Koforidua',
  'Sunyani',
  'Techiman',
  'Sekondi',
] as const

export const CURRENCIES = [DEFAULT_CURRENCY] as const

/**
 * GhanaPost GPS digital address, e.g. GA-184-6204.
 * Region code (2 letters), district code (3 digits), unique code (4 digits).
 */
export const GHANAPOST_GPS_PATTERN = /^[A-Z]{2}-\d{3}-\d{4}$/

export function isValidGhanaPostGps(value: string): boolean {
  return GHANAPOST_GPS_PATTERN.test(value.trim().toUpperCase())
}

export interface ReferenceData {
  country: 'GH'
  defaultCurrency: string
  currencies: readonly string[]
  defaultAreaUnit: string
  areaUnits: readonly string[]
  propertyTypes: readonly string[]
  transactionTypes: readonly string[]
  propertyStatuses: readonly string[]
  rentalFrequencies: readonly string[]
  amenities: readonly string[]
  regions: ReadonlyArray<{ code: string; name: string }>
  popularCities: readonly string[]
  gpsFormat: string
}

export function getReferenceData(): ReferenceData {
  return {
    country: 'GH',
    defaultCurrency: process.env.DEFAULT_CURRENCY || DEFAULT_CURRENCY,
    currencies: CURRENCIES,
    defaultAreaUnit: process.env.DEFAULT_AREA_UNIT || DEFAULT_AREA_UNIT,
    areaUnits: AREA_UNITS,
    propertyTypes: PROPERTY_TYPES,
    transactionTypes: TRANSACTION_TYPES,
    propertyStatuses: PROPERTY_STATUSES,
    rentalFrequencies: RENTAL_FREQUENCIES,
    amenities: AMENITIES,
    regions: GHANA_REGIONS,
    popularCities: POPULAR_CITIES,
    gpsFormat: 'GA-184-6204',
  }
}
