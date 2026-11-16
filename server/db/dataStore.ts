import { getSupabaseClient } from './supabaseClient'
import {
  initialProfiles,
  initialProperties,
  initialReviews,
  initialPlatformSettings,
  initialNotificationLogs,
  initialAuditLogs,
} from './seedData'
import {
  Property,
  UserProfile,
  ViewingRequest,
  Message,
  Review,
  Favorite,
  NotificationLog,
  AuditLog,
  PlatformSetting,
  EmailOtpRecord,
} from '../types'
import { hashPassword, verifyPasswordHash } from '../utils/password'
import { DEMO_ACCOUNTS, DEMO_ACCOUNT_PASSWORD } from './demoAccounts'

/**
 * Data store layer
 * 
 * Provides unified, resilient data access operations. If remote Supabase is connected,
 * queries and mutations target the Supabase PostgreSQL database. Otherwise, uses an
 * in-memory state repository with pre-seeded real-world demo data.
 */
class DataStore {
  private profiles: Map<string, UserProfile> = new Map()
  private properties: Map<string, Property> = new Map()
  private viewingRequests: Map<string, ViewingRequest> = new Map()
  private messages: Map<string, Message> = new Map()
  private reviews: Map<string, Review> = new Map()
  private favorites: Set<string> = new Set() // "userId:propertyId"
  private notificationLogs: Map<string, NotificationLog> = new Map()
  private auditLogs: AuditLog[] = []
  private platformSettings: Map<string, PlatformSetting> = new Map()
  private otpRecords: Map<string, EmailOtpRecord> = new Map()
  private passwords: Map<string, string> = new Map()

  constructor() {
    this.seedDefaults()
  }

  private seedDefaults() {
    initialProfiles.forEach((p) => {
      this.profiles.set(p.id, { ...p })
      const seededHash = hashPassword('password123')
      this.passwords.set(p.email.toLowerCase(), seededHash)
      this.passwords.set(p.id, seededHash)
    })

    // Demo personas shown on the sign-in screen share the documented demo password
    Object.entries(DEMO_ACCOUNTS).forEach(([email, account]) => {
      const demoHash = hashPassword(DEMO_ACCOUNT_PASSWORD)
      this.passwords.set(email, demoHash)
      this.passwords.set(account.id, demoHash)
    })
    initialProperties.forEach((p) => {
      const owner = this.profiles.get(p.owner_id)
      this.properties.set(p.id, {
        ...p,
        profiles: owner ? { ...owner, avg_rating: 4.9, review_count: 5 } : undefined,
      })
    })
    initialReviews.forEach((r) => this.reviews.set(r.id, { ...r }))
    initialPlatformSettings.forEach((s) => this.platformSettings.set(s.key, { ...s }))
    initialNotificationLogs.forEach((n) => this.notificationLogs.set(n.id, { ...n }))
    this.auditLogs = [...initialAuditLogs]
  }

  // --- PROFILES ---
  async getProfile(userId: string): Promise<UserProfile | null> {
    const client = getSupabaseClient()
    if (client) {
      try {
        const { data, error } = await client.from('profiles').select('*').eq('id', userId).maybeSingle()
        if (!error && data) return data as UserProfile
      } catch (_) {}
    }
    return this.profiles.get(userId) || null
  }

  async upsertProfile(profile: Partial<UserProfile> & { id: string }): Promise<UserProfile> {
    const existing = this.profiles.get(profile.id) || {
      id: profile.id,
      name: profile.name || 'User',
      email: profile.email || '',
      role: profile.role || 'buyer',
      is_active: true,
      created_at: new Date().toISOString(),
    }
    const updated: UserProfile = { ...existing, ...profile }
    this.profiles.set(profile.id, updated)

    const client = getSupabaseClient()
    if (client) {
      try {
        await client.from('profiles').upsert(updated)
      } catch (_) {}
    }

    return updated
  }

  async listProfiles(): Promise<UserProfile[]> {
    const client = getSupabaseClient()
    if (client) {
      try {
        const { data, error } = await client.from('profiles').select('*').order('created_at', { ascending: false })
        if (!error && data && data.length > 0) return data as UserProfile[]
      } catch (_) {}
    }
    return Array.from(this.profiles.values())
  }

  // --- PROPERTIES ---
  async listProperties(filters: {
    status?: string
    transactionType?: string
    propertyType?: string
    minPrice?: number
    maxPrice?: number
    city?: string
    q?: string
    ownerId?: string
    sortBy?: string
  } = {}): Promise<Property[]> {
    const client = getSupabaseClient()
    if (client) {
      try {
        let query = client.from('properties').select('*, profiles(*)')
        if (filters.status) query = query.eq('status', filters.status)
        if (filters.transactionType) query = query.eq('transaction_type', filters.transactionType)
        if (filters.propertyType) query = query.eq('property_type', filters.propertyType)
        if (filters.ownerId) query = query.eq('owner_id', filters.ownerId)
        if (filters.minPrice) query = query.gte('price', filters.minPrice)
        if (filters.maxPrice) query = query.lte('price', filters.maxPrice)
        if (filters.q) {
          query = query.or(`title.ilike.%${filters.q}%,city.ilike.%${filters.q}%,area.ilike.%${filters.q}%`)
        }
        if (filters.sortBy === 'price_asc') query = query.order('price', { ascending: true })
        else if (filters.sortBy === 'price_desc') query = query.order('price', { ascending: false })
        else query = query.order('created_at', { ascending: false })

        const { data, error } = await query
        if (!error && data && data.length > 0) {
          return data as Property[]
        }
      } catch (_) {}
    }

    let items = Array.from(this.properties.values())

    if (filters.status) {
      items = items.filter((p) => p.status === filters.status)
    }
    if (filters.transactionType) {
      items = items.filter((p) => p.transaction_type === filters.transactionType)
    }
    if (filters.propertyType) {
      items = items.filter((p) => p.property_type === filters.propertyType)
    }
    if (filters.ownerId) {
      items = items.filter((p) => p.owner_id === filters.ownerId)
    }
    if (filters.minPrice) {
      items = items.filter((p) => p.price >= (filters.minPrice || 0))
    }
    if (filters.maxPrice) {
      items = items.filter((p) => p.price <= (filters.maxPrice || Infinity))
    }
    if (filters.q) {
      const term = filters.q.toLowerCase()
      items = items.filter(
        (p) =>
          p.title.toLowerCase().includes(term) ||
          p.city.toLowerCase().includes(term) ||
          p.area.toLowerCase().includes(term) ||
          p.description.toLowerCase().includes(term)
      )
    }

    // Attach seller profile & ratings
    items = items.map((p) => {
      const owner = this.profiles.get(p.owner_id)
      return {
        ...p,
        profiles: owner ? { ...owner, avg_rating: 4.9, review_count: 5 } : p.profiles,
      }
    })

    if (filters.sortBy === 'price_asc') {
      items.sort((a, b) => a.price - b.price)
    } else if (filters.sortBy === 'price_desc') {
      items.sort((a, b) => b.price - a.price)
    } else {
      items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    }

    return items
  }

  async getPropertyById(id: string): Promise<Property | null> {
    const client = getSupabaseClient()
    if (client) {
      try {
        const { data, error } = await client.from('properties').select('*, profiles(*)').eq('id', id).maybeSingle()
        if (!error && data) return data as Property
      } catch (_) {}
    }

    const prop = this.properties.get(id)
    if (!prop) return null

    const owner = this.profiles.get(prop.owner_id)
    return {
      ...prop,
      profiles: owner ? { ...owner, avg_rating: 4.9, review_count: 5 } : prop.profiles,
    }
  }

  async createProperty(property: Omit<Property, 'id' | 'created_at'>): Promise<Property> {
    const newProperty: Property = {
      ...property,
      id: `prop-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      created_at: new Date().toISOString(),
      views_count: 0,
      is_verified: property.is_verified ?? false,
    }

    this.properties.set(newProperty.id, newProperty)

    const client = getSupabaseClient()
    if (client) {
      try {
        const { data, error } = await client.from('properties').insert(newProperty).select().single()
        if (!error && data) return data as Property
      } catch (_) {}
    }

    return newProperty
  }

  async updateProperty(id: string, updates: Partial<Property>): Promise<Property | null> {
    const existing = this.properties.get(id)
    if (!existing) return null

    const updated = { ...existing, ...updates }
    this.properties.set(id, updated)

    const client = getSupabaseClient()
    if (client) {
      try {
        await client.from('properties').update(updates).eq('id', id)
      } catch (_) {}
    }

    return updated
  }

  async deleteProperty(id: string): Promise<boolean> {
    const existed = this.properties.delete(id)
    const client = getSupabaseClient()
    if (client) {
      try {
        await client.from('properties').delete().eq('id', id)
      } catch (_) {}
    }
    return existed
  }

  async incrementPropertyViews(id: string): Promise<number> {
    const prop = this.properties.get(id)
    if (!prop) return 0
    prop.views_count = (prop.views_count || 0) + 1
    this.properties.set(id, prop)
    return prop.views_count
  }

  // --- VIEWING REQUESTS ---
  async listViewingRequests(userId: string, role?: string): Promise<ViewingRequest[]> {
    const client = getSupabaseClient()
    if (client) {
      try {
        const query = client.from('viewing_requests').select('*, properties(*), profiles(*)')
        const { data, error } = await query
        if (!error && data) return data as ViewingRequest[]
      } catch (_) {}
    }

    const items = Array.from(this.viewingRequests.values())
    if (role === 'owner') {
      return items.filter((v) => {
        const prop = this.properties.get(v.property_id)
        return prop && prop.owner_id === userId
      })
    }
    return items.filter((v) => v.user_id === userId)
  }

  async createViewingRequest(req: Omit<ViewingRequest, 'id' | 'created_at'>): Promise<ViewingRequest> {    const newReq: ViewingRequest = {
      ...req,
      id: `view-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      created_at: new Date().toISOString(),
    }
    const prop = this.properties.get(newReq.property_id)
    const profile = this.profiles.get(newReq.user_id)
    newReq.properties = prop
    newReq.profiles = profile

    this.viewingRequests.set(newReq.id, newReq)

    const client = getSupabaseClient()
    if (client) {
      try {
        await client.from('viewing_requests').insert({
          id: newReq.id,
          property_id: newReq.property_id,
          user_id: newReq.user_id,
          status: newReq.status,
          notes: newReq.notes,
          requested_date: newReq.requested_date,
        })
      } catch (_) {}
    }

    return newReq
  }

  async listAllViewingRequests(): Promise<ViewingRequest[]> {
    const client = getSupabaseClient()
    if (client) {
      try {
        const { data, error } = await client
          .from('viewing_requests')
          .select('*, properties(*), profiles(*)')
          .order('created_at', { ascending: false })
        if (!error && data) return data as ViewingRequest[]
      } catch (_) {}
    }
    return Array.from(this.viewingRequests.values())
  }

  async getViewingRequestById(id: string): Promise<ViewingRequest | null> {    const client = getSupabaseClient()
    if (client) {
      try {
        const { data, error } = await client
          .from('viewing_requests')
          .select('*, properties(*), profiles(*)')
          .eq('id', id)
          .maybeSingle()
        if (!error && data) return data as ViewingRequest
      } catch (_) {}
    }
    return this.viewingRequests.get(id) || null
  }

  async updateViewingRequestStatus(id: string, status: ViewingRequest['status']): Promise<ViewingRequest | null> {    const existing = this.viewingRequests.get(id)
    if (!existing) return null
    existing.status = status
    this.viewingRequests.set(id, existing)

    const client = getSupabaseClient()
    if (client) {
      try {
        await client.from('viewing_requests').update({ status }).eq('id', id)
      } catch (_) {}
    }

    return existing
  }

  // --- MESSAGES ---
  async listMessages(userId: string, otherUserId?: string, propertyId?: string): Promise<Message[]> {
    const client = getSupabaseClient()
    if (client) {
      try {
        let query = client.from('messages').select('*, properties(*)')
        if (otherUserId) {
          query = query.or(
            `and(sender_id.eq.${userId},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${userId})`
          )
        } else {
          query = query.or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
        }
        const { data, error } = await query.order('created_at', { ascending: true })
        if (!error && data) return data as Message[]
      } catch (_) {}
    }

    let msgs = Array.from(this.messages.values()).filter(
      (m) => m.sender_id === userId || m.receiver_id === userId
    )
    if (otherUserId) {
      msgs = msgs.filter(
        (m) =>
          (m.sender_id === userId && m.receiver_id === otherUserId) ||
          (m.sender_id === otherUserId && m.receiver_id === userId)
      )
    }
    if (propertyId) {
      msgs = msgs.filter((m) => m.property_id === propertyId)
    }

    return msgs.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
  }

  async listAllMessages(): Promise<Message[]> {
    const client = getSupabaseClient()
    if (client) {
      try {
        const { data, error } = await client
          .from('messages')
          .select('id, sender_id, receiver_id, property_id, content, is_read, created_at')
          .order('created_at', { ascending: false })
        if (!error && data) return data as Message[]
      } catch (_) {}
    }
    return Array.from(this.messages.values())
  }

  async sendMessage(msg: Omit<Message, 'id' | 'created_at' | 'is_read'>): Promise<Message> {    const newMsg: Message = {
      ...msg,
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      is_read: false,
      created_at: new Date().toISOString(),
      sender: this.profiles.get(msg.sender_id) || undefined,
      receiver: this.profiles.get(msg.receiver_id) || undefined,
      properties: msg.property_id ? this.properties.get(msg.property_id) : undefined,
    }

    this.messages.set(newMsg.id, newMsg)

    const client = getSupabaseClient()
    if (client) {
      try {
        await client.from('messages').insert({
          id: newMsg.id,
          sender_id: newMsg.sender_id,
          receiver_id: newMsg.receiver_id,
          property_id: newMsg.property_id,
          content: newMsg.content,
          is_read: false,
        })
      } catch (_) {}
    }

    return newMsg
  }

  async markMessagesAsRead(receiverId: string, senderId: string): Promise<void> {
    this.messages.forEach((m) => {
      if (m.receiver_id === receiverId && m.sender_id === senderId) {
        m.is_read = true
      }
    })

    const client = getSupabaseClient()
    if (client) {
      try {
        await client.from('messages').update({ is_read: true }).eq('receiver_id', receiverId).eq('sender_id', senderId)
      } catch (_) {}
    }
  }

  // --- REVIEWS ---
  async listReviewsForSeller(sellerId: string): Promise<Review[]> {
    const client = getSupabaseClient()
    if (client) {
      try {
        const { data, error } = await client.from('reviews').select('*').eq('seller_id', sellerId).order('created_at', { ascending: false })
        if (!error && data) return data as Review[]
      } catch (_) {}
    }

    return Array.from(this.reviews.values())
      .filter((r) => r.seller_id === sellerId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  }

  async createReview(rev: Omit<Review, 'id' | 'created_at'>): Promise<Review> {
    const newRev: Review = {
      ...rev,
      id: `rev-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      created_at: new Date().toISOString(),
    }
    this.reviews.set(newRev.id, newRev)

    const client = getSupabaseClient()
    if (client) {
      try {
        await client.from('reviews').insert(newRev)
      } catch (_) {}
    }

    return newRev
  }

  // --- FAVORITES ---
  async getFavorites(userId: string): Promise<Property[]> {
    const client = getSupabaseClient()
    if (client) {
      try {
        const { data, error } = await client.from('favorites').select('property_id, properties(*, profiles(*))').eq('user_id', userId)
        if (!error && data) {
          return data.map((d: any) => d.properties).filter(Boolean) as Property[]
        }
      } catch (_) {}
    }

    const propIds: string[] = []
    this.favorites.forEach((key) => {
      if (key.startsWith(`${userId}:`)) {
        propIds.push(key.split(':')[1])
      }
    })

    return propIds.map((id) => this.properties.get(id)).filter(Boolean) as Property[]
  }

  async toggleFavorite(userId: string, propertyId: string): Promise<{ isFavorited: boolean }> {
    const key = `${userId}:${propertyId}`
    const isFav = this.favorites.has(key)

    const client = getSupabaseClient()
    if (isFav) {
      this.favorites.delete(key)
      if (client) {
        try {
          await client.from('favorites').delete().eq('user_id', userId).eq('property_id', propertyId)
        } catch (_) {}
      }
      return { isFavorited: false }
    } else {
      this.favorites.add(key)
      if (client) {
        try {
          await client.from('favorites').insert({ user_id: userId, property_id: propertyId })
        } catch (_) {}
      }
      return { isFavorited: true }
    }
  }

  // --- NOTIFICATION & AUDIT LOGS ---
  async logNotification(log: Omit<NotificationLog, 'id' | 'created_at'>): Promise<NotificationLog> {
    const newLog: NotificationLog = {
      ...log,
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      created_at: new Date().toISOString(),
    }
    this.notificationLogs.set(newLog.id, newLog)

    const client = getSupabaseClient()
    if (client) {
      try {
        await client.from('notification_logs').insert(newLog)
      } catch (_) {}
    }
    return newLog
  }

  async listNotificationLogs(): Promise<NotificationLog[]> {
    const client = getSupabaseClient()
    if (client) {
      try {
        const { data, error } = await client.from('notification_logs').select('*').order('created_at', { ascending: false })
        if (!error && data) return data as NotificationLog[]
      } catch (_) {}
    }
    return Array.from(this.notificationLogs.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
  }

  async logAudit(log: Omit<AuditLog, 'id' | 'created_at'>): Promise<AuditLog> {
    const newLog: AuditLog = {
      ...log,
      id: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      created_at: new Date().toISOString(),
    }
    this.auditLogs.unshift(newLog)

    const client = getSupabaseClient()
    if (client) {
      try {
        await client.from('audit_logs').insert(newLog)
      } catch (_) {}
    }
    return newLog
  }

  async listAuditLogs(): Promise<AuditLog[]> {
    const client = getSupabaseClient()
    if (client) {
      try {
        const { data, error } = await client.from('audit_logs').select('*').order('created_at', { ascending: false })
        if (!error && data) return data as AuditLog[]
      } catch (_) {}
    }
    return [...this.auditLogs]
  }

  // --- SETTINGS ---
  async getSettings(): Promise<PlatformSetting[]> {
    const client = getSupabaseClient()
    if (client) {
      try {
        const { data, error } = await client.from('platform_settings').select('*')
        if (!error && data && data.length > 0) return data as PlatformSetting[]
      } catch (_) {}
    }
    return Array.from(this.platformSettings.values())
  }

  async updateSetting(key: string, value: any): Promise<PlatformSetting> {
    const setting: PlatformSetting = {
      key,
      value,
      updated_at: new Date().toISOString(),
    }
    this.platformSettings.set(key, setting)

    const client = getSupabaseClient()
    if (client) {
      try {
        await client.from('platform_settings').upsert(setting)
      } catch (_) {}
    }
    return setting
  }

  // --- OTP & EMAIL VERIFICATION ---
  async createEmailOtp(
    email: string,
    purpose: 'registration' | 'email_verification' | 'password_reset' = 'registration'
  ): Promise<{ code: string; expires_at: number; record: EmailOtpRecord }> {
    const normalizedEmail = email.trim().toLowerCase()
    // Generate 6 digit numeric code
    const code = Math.floor(100000 + Math.random() * 900000).toString()
    const expires_at = Date.now() + 10 * 60 * 1000 // 10 minutes

    const record: EmailOtpRecord = {
      id: `otp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      email: normalizedEmail,
      code,
      expires_at,
      created_at: new Date().toISOString(),
      attempts: 0,
      verified: false,
      purpose,
    }

    this.otpRecords.set(normalizedEmail, record)

    // Log notification (verification codes are never written to logs)
    await this.logNotification({
      owner_id: 'system',
      renter_id: 'system',
      trigger_type: 'system',
      channel: 'email',
      message: `XProperty verification code dispatched to ${normalizedEmail} (valid for 10 minutes).`,
      status: 'delivered',
      owner_email: normalizedEmail,
    })

    // Log security audit
    await this.logAudit({
      actor_id: 'auth-service',
      actor_email: normalizedEmail,
      action: 'OTP_DISPATCHED',
      target_type: 'email_verification',
      target_id: normalizedEmail,
      target_label: `Verification code generated for ${normalizedEmail}`,
      metadata: { purpose, expires_in_seconds: 600 },
    })

    return { code, expires_at, record }
  }

  async verifyEmailOtp(
    email: string,
    code: string
  ): Promise<{ verified: boolean; error?: string; token?: string }> {
    const normalizedEmail = email.trim().toLowerCase()
    const record = this.otpRecords.get(normalizedEmail)

    if (!record) {
      return { verified: false, error: 'No verification code found for this email. Please request a new code.' }
    }

    if (Date.now() > record.expires_at) {
      this.otpRecords.delete(normalizedEmail)
      return { verified: false, error: 'Verification code has expired. Please request a fresh code.' }
    }

    if (record.attempts >= 5) {
      this.otpRecords.delete(normalizedEmail)
      return { verified: false, error: 'Too many incorrect attempts. Please request a new verification code.' }
    }

    if (record.code.trim() !== code.trim()) {
      record.attempts += 1
      return { 
        verified: false, 
        error: `Invalid verification code. ${Math.max(0, 5 - record.attempts)} attempts remaining.` 
      }
    }

    // Code is valid
    const verification_token = `vtok_${Date.now()}_${Math.random().toString(36).substring(2, 12)}`
    record.verified = true
    record.verification_token = verification_token

    // Log security audit
    await this.logAudit({
      actor_id: 'auth-service',
      actor_email: normalizedEmail,
      action: 'OTP_VERIFIED',
      target_type: 'email_verification',
      target_id: normalizedEmail,
      target_label: `Email successfully verified: ${normalizedEmail}`,
      metadata: { purpose: record.purpose },
    })

    return { verified: true, token: verification_token }
  }

  async getLatestOtp(email: string): Promise<EmailOtpRecord | null> {
    const normalizedEmail = email.trim().toLowerCase()
    return this.otpRecords.get(normalizedEmail) || null
  }

  async consumeOtp(email: string): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase()
    this.otpRecords.delete(normalizedEmail)
  }

  // --- PASSWORD & CREDENTIAL MANAGEMENT ---
  async setPassword(userIdOrEmail: string, password: string): Promise<void> {
    const key = userIdOrEmail.trim().toLowerCase()
    this.passwords.set(key, hashPassword(password))
  }

  async hasPassword(userIdOrEmail: string): Promise<boolean> {
    return this.passwords.has(userIdOrEmail.trim().toLowerCase())
  }

  async verifyPassword(userIdOrEmail: string, password: string): Promise<boolean> {
    if (!password || typeof password !== 'string' || password.trim() === '') {
      return false
    }
    const key = userIdOrEmail.trim().toLowerCase()
    const stored = this.passwords.get(key)
    if (!stored) return false
    return verifyPasswordHash(password, stored)
  }

  // --- EMAIL UPDATE ---
  async updateEmail(userId: string, newEmail: string): Promise<UserProfile | null> {
    const profile = await this.getProfile(userId)
    if (!profile) return null

    const oldEmail = profile.email.toLowerCase()
    const normalizedNew = newEmail.trim().toLowerCase()

    // Transfer password if exists
    const pwd = this.passwords.get(oldEmail) || this.passwords.get(userId)
    if (pwd) {
      this.passwords.set(normalizedNew, pwd)
      this.passwords.set(userId, pwd)
    }

    const updatedProfile: UserProfile = {
      ...profile,
      email: normalizedNew,
      email_verified: true,
      is_verified: true,
    }

    this.profiles.set(userId, updatedProfile)

    // Sync with Supabase PostgreSQL if available
    const client = getSupabaseClient()
    if (client) {
      try {
        await client
          .from('profiles')
          .update({ email: normalizedNew, email_verified: true, is_verified: true })
          .eq('id', userId)
      } catch (_) {}
    }

    await this.logAudit({
      actor_id: userId,
      actor_email: normalizedNew,
      action: 'USER_EMAIL_UPDATED',
      target_type: 'user',
      target_id: userId,
      target_label: `Email updated from ${oldEmail} to ${normalizedNew}`,
      metadata: { oldEmail, newEmail: normalizedNew },
    })

    return updatedProfile
  }
}

export const dataStore = new DataStore()
