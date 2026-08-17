export interface UserProfile {
  id: string
  name: string
  email: string
  phone?: string
  role: 'buyer' | 'owner' | 'admin'
  is_active: boolean
  is_verified?: boolean
  email_verified?: boolean
  created_at: string
  avatar_url?: string
}

export interface Property {
  id: string
  owner_id: string
  title: string
  description: string
  price: number
  transaction_type: 'sale' | 'rent'
  property_type: 'house' | 'land' | 'shop' | 'office' | 'apartment'
  city: string
  area: string
  size?: number
  rooms?: number
  images: string[]
  status: 'available' | 'pending' | 'sold' | 'rented'
  is_verified: boolean
  created_at: string
  views_count?: number
  profiles?: Partial<UserProfile> & {
    avg_rating?: number | null
    review_count?: number
  }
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

export interface NotificationLog {
  id: string
  owner_id: string
  renter_id: string
  property_id?: string
  trigger_type: 'message' | 'view_request' | 'system'
  channel: 'sms' | 'email' | 'push' | 'in_app'
  message: string
  status: 'sent' | 'failed' | 'delivered'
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
  role: 'buyer' | 'owner' | 'admin'
  name: string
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

