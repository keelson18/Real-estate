import type { UserRole } from '../config/roles'

export type { UserRole }

export interface Actor {
  id: string
  email: string
  role: UserRole
  name?: string
  agency_id?: string
}

export type PropertyType =
  | 'house'
  | 'apartment'
  | 'land'
  | 'shop'
  | 'office'
  | 'warehouse'
  | 'commercial'
  | 'mixed_use'

export type TransactionType = 'sale' | 'rent' | 'lease' | 'short_let'

export type PropertyStatus =
  | 'draft'
  | 'pending'
  | 'available'
  | 'reserved'
  | 'sold'
  | 'rented'
  | 'archived'

export type RentalFrequency =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'semi_annual'
  | 'annual'

export type AreaUnit = 'sqm' | 'sqft' | 'acre' | 'hectare'

export interface UserProfile {
  id: string
  name: string
  email: string
  phone?: string
  role: UserRole
  is_active: boolean
  is_verified?: boolean
  email_verified?: boolean
  created_at: string
  avatar_url?: string
  /** Ghana region code or name; stored as text so the list remains configurable. */
  region?: string
  gps_address?: string
  whatsapp?: string
  agency_id?: string
  verification_status?: 'unverified' | 'pending' | 'verified' | 'rejected'
  verified_at?: string
  notification_pref?: string
}

export interface Property {
  id: string
  owner_id: string
  title: string
  description: string
  price: number
  transaction_type: TransactionType
  property_type: PropertyType
  city: string
  area: string
  region?: string
  gps_address?: string
  latitude?: number
  longitude?: number
  size?: number
  area_unit?: AreaUnit
  rooms?: number
  bathrooms?: number
  images: string[]
  amenities?: string[]
  rental_frequency?: RentalFrequency
  currency?: string
  status: PropertyStatus
  is_verified: boolean
  created_at: string
  updated_at?: string
  published_at?: string
  views_count?: number
  agency_id?: string
  profiles?: Partial<UserProfile> & {
    avg_rating?: number | null
    review_count?: number
  }
}

export interface PropertyStatusHistory {
  id: string
  property_id: string
  from_status: PropertyStatus | null
  to_status: PropertyStatus
  changed_by: string
  changed_by_email?: string
  reason?: string
  created_at: string
}

export interface ViewingRequest {
  id: string
  property_id: string
  user_id: string
  status: 'pending' | 'accepted' | 'rejected' | 'completed' | 'cancelled'
  notes?: string
  requested_date?: string
  time_slot?: string
  created_at: string
  properties?: Partial<Property>
  profiles?: Partial<UserProfile>
}

export interface Message {
  id: string
  sender_id: string
  receiver_id: string
  property_id?: string
  content: string
  is_read: boolean
  created_at: string
  properties?: Partial<Property>
  sender?: Partial<UserProfile>
  receiver?: Partial<UserProfile>
}

export interface Review {
  id: string
  seller_id: string
  reviewer_id: string
  property_id?: string
  rating: number
  comment: string
  is_verified_buyer: boolean
  created_at: string
  reviewer_name?: string
  reviewer?: Partial<UserProfile>
}

export interface Favorite {
  id: string
  user_id: string
  property_id: string
  created_at: string
  properties?: Property
}

export type NotificationChannel = 'sms' | 'email' | 'push' | 'in_app' | 'whatsapp'
export type NotificationStatus = 'queued' | 'sent' | 'delivered' | 'failed' | 'skipped'

export interface NotificationLog {
  id: string
  owner_id: string
  renter_id: string
  property_id?: string
  trigger_type: 'message' | 'view_request' | 'system'
  channel: NotificationChannel
  message: string
  status: NotificationStatus
  provider?: string
  error?: string
  created_at: string
  owner_email?: string
  renter_email?: string
}

export interface AuditLog {
  id: string
  actor_id: string
  actor_email: string
  action: string
  target_type?: string
  target_id?: string
  target_label?: string
  metadata?: Record<string, any>
  created_at: string
}

export interface PlatformSetting {
  key: string
  value: string | number | boolean | Record<string, any>
  description?: string
  updated_at: string
}

export interface AuthenticatedUser {
  id: string
  email: string
  role: UserRole
  name: string
  agency_id?: string
}

export interface EmailOtpRecord {
  id: string
  email: string
  code: string
  expires_at: number // unix timestamp ms
  created_at: string
  attempts: number
  verified: boolean
  purpose: 'registration' | 'email_verification' | 'password_reset'
  verification_token?: string
}
