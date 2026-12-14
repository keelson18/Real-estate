import { getSupabaseClient } from './supabaseClient'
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
  PropertyStatusHistory,
} from '../types'
import { hashPassword, verifyPasswordHash } from '../utils/password'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value)
}

export interface PropertyFilters {
  status?: string
  statuses?: string[]
  transactionType?: string
  propertyType?: string
  minPrice?: number
  maxPrice?: number
  city?: string
  region?: string
  rentalFrequency?: string
  currency?: string
  q?: string
  ownerId?: string
  sortBy?: string
}

type ViewingRequestSummary = Pick<ViewingRequest, 'id' | 'status' | 'created_at'> & {
  properties: Pick<Property, 'title' | 'price'>[]
}

/**
 * Data store layer
 * 
 * Application data is persisted in Supabase. The in-memory maps below are an isolated
 * test adapter populated only by tests; production operations require the remote client.
 */
class DataStore {
  private profiles: Map<string, UserProfile> = new Map()
  private properties: Map<string, Property> = new Map()
  private viewingRequests: Map<string, ViewingRequest> = new Map()
  private messages: Map<string, Message> = new Map()
  private reviews: Map<string, Review> = new Map()
  private favorites: Set<string> = new Set() // "userId:propertyId"
  private propertyStatusHistory: PropertyStatusHistory[] = []
  private notificationLogs: Map<string, NotificationLog> = new Map()
  private auditLogs: AuditLog[] = []
  private platformSettings: Map<string, PlatformSetting> = new Map()
  private passwords: Map<string, string> = new Map()
  private testFixturesSeeded = false

  constructor() {}

  prepareTestFixtures(fixtures: {
    initialProfiles: UserProfile[]
    initialProperties: Property[]
    initialReviews: Review[]
    initialPlatformSettings: PlatformSetting[]
    initialNotificationLogs: NotificationLog[]
    initialAuditLogs: AuditLog[]
  }) {
    if (process.env.NODE_ENV === 'test' && !this.testFixturesSeeded) {
      this.testFixturesSeeded = true
      this.seedDefaults(fixtures)
      const testProfiles: UserProfile[] = [
        { id: 'usr-buyer-test', name: 'Test Buyer', email: 'buyer@test.xproperty.local', phone: '', role: 'buyer', is_active: true, created_at: new Date().toISOString() },
        { id: 'usr-owner-test', name: 'Test Owner', email: 'owner@test.xproperty.local', phone: '', role: 'owner', is_active: true, created_at: new Date().toISOString() },
      ]
      for (const profile of testProfiles) {
        this.profiles.set(profile.id, profile)
        const passwordHash = hashPassword('password123')
        this.passwords.set(profile.email, passwordHash)
        this.passwords.set(profile.id, passwordHash)
      }
    }
  }

  private seedDefaults(fixtures: Parameters<DataStore['prepareTestFixtures']>[0]) {
    fixtures.initialProfiles.forEach((p) => {
      this.profiles.set(p.id, { ...p })
      const seededHash = hashPassword('password123')
      this.passwords.set(p.email.toLowerCase(), seededHash)
      this.passwords.set(p.id, seededHash)
    })

    fixtures.initialProperties.forEach((p) => {
      this.properties.set(p.id, { ...p })
    })
    fixtures.initialReviews.forEach((r) => this.reviews.set(r.id, { ...r }))
    fixtures.initialPlatformSettings.forEach((s) => this.platformSettings.set(s.key, { ...s }))
    fixtures.initialNotificationLogs.forEach((n) => this.notificationLogs.set(n.id, { ...n }))
    this.auditLogs = [...fixtures.initialAuditLogs]
  }

  // --- PROFILES ---
  async getProfile(userId: string): Promise<UserProfile | null> {
    const client = getSupabaseClient()
    if (client) {
      try {
        const { data, error } = await client.from('profiles').select('*').eq('id', userId).maybeSingle()
        if (error) throw error
        return data as UserProfile | null
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') throw err
      }
    }
    return this.profiles.get(userId) || null
  }

  async upsertProfile(profile: Partial<UserProfile> & { id: string }): Promise<UserProfile> {
    const serverClient = getSupabaseClient()
    if (serverClient && process.env.NODE_ENV !== 'test') {
      const { data, error } = await serverClient.from('profiles').upsert(profile).select().single()
      if (error) throw error
      return data as UserProfile
    }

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

  async updateProfileFields(id: string, updates: Partial<UserProfile>): Promise<UserProfile | null> {
    const serverClient = getSupabaseClient()
    if (serverClient && process.env.NODE_ENV !== 'test') {
      const { id: _id, created_at: _createdAt, ...safeUpdates } = updates
      const { data, error } = await serverClient.from('profiles').update(safeUpdates).eq('id', id).select().maybeSingle()
      if (error) throw error
      return data as UserProfile | null
    }

    const existing = this.profiles.get(id)
    if (!existing) return null
    const updated = { ...existing, ...updates, id }
    this.profiles.set(id, updated)
    return updated
  }

  async listProfiles(): Promise<UserProfile[]> {
    const client = getSupabaseClient()
    if (client) {
      try {
        const { data, error } = await client.from('profiles').select('*').order('created_at', { ascending: false })
        if (error) throw error
        return (data || []) as UserProfile[]
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') throw err
      }
    }
    return Array.from(this.profiles.values())
  }

  // --- PROPERTIES ---
  private applyTestPropertyFilters(items: Property[], filters: PropertyFilters): Property[] {
    let result = items

    if (filters.status) {
      result = result.filter((p) => p.status === filters.status)
    }
    if (filters.statuses) {
      result = result.filter((p) => filters.statuses!.includes(p.status))
    }
    if (filters.transactionType) {
      result = result.filter((p) => p.transaction_type === filters.transactionType)
    }
    if (filters.propertyType) {
      result = result.filter((p) => p.property_type === filters.propertyType)
    }
    if (filters.ownerId) {
      result = result.filter((p) => p.owner_id === filters.ownerId)
    }
    if (filters.region) {
      const region = filters.region.toLowerCase()
      result = result.filter((p) => (p.region || '').toLowerCase() === region)
    }
    if (filters.rentalFrequency) {
      result = result.filter((p) => p.rental_frequency === filters.rentalFrequency)
    }
    if (filters.currency) {
      result = result.filter((p) => (p.currency || 'GHS').toUpperCase() === filters.currency!.toUpperCase())
    }
    if (filters.minPrice) {
      result = result.filter((p) => p.price >= (filters.minPrice || 0))
    }
    if (filters.maxPrice) {
      result = result.filter((p) => p.price <= (filters.maxPrice || Infinity))
    }
    if (filters.q) {
      const term = filters.q.toLowerCase()
      result = result.filter(
        (p) =>
          p.title.toLowerCase().includes(term) ||
          p.city.toLowerCase().includes(term) ||
          p.area.toLowerCase().includes(term) ||
          p.description.toLowerCase().includes(term) ||
          (p.gps_address || '').toLowerCase().includes(term)
      )
    }

    return result
  }

  private sortTestProperties(items: Property[], sortBy?: string): Property[] {
    const sorted = [...items]
    if (sortBy === 'price_asc') sorted.sort((a, b) => a.price - b.price)
    else if (sortBy === 'price_desc') sorted.sort((a, b) => b.price - a.price)
    else if (sortBy === 'oldest') sorted.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    else if (sortBy === 'views') sorted.sort((a, b) => (b.views_count || 0) - (a.views_count || 0))
    else sorted.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    return sorted
  }

  /** Attaches the listing owner with real rating aggregates (never fabricated). */
  private attachOwner(property: Property): Property {
    const owner = this.profiles.get(property.owner_id)
    if (!owner) return property

    const ownerReviews = Array.from(this.reviews.values()).filter((review) => review.seller_id === owner.id)
    const reviewCount = ownerReviews.length
    const avgRating = reviewCount > 0
      ? Math.round((ownerReviews.reduce((sum, review) => sum + review.rating, 0) / reviewCount) * 10) / 10
      : null

    return {
      ...property,
      profiles: { ...owner, avg_rating: avgRating, review_count: reviewCount },
    }
  }

  async listProperties(filters: PropertyFilters = {}): Promise<Property[]> {
    const client = getSupabaseClient()
    if (client) {
      try {
        let query = client.from('properties').select('*, profiles(*)')
        if (filters.statuses) query = query.in('status', filters.statuses)
        else if (filters.status) query = query.eq('status', filters.status)
        if (filters.transactionType) query = query.eq('transaction_type', filters.transactionType)
        if (filters.propertyType) query = query.eq('property_type', filters.propertyType)
        if (filters.ownerId) query = query.eq('owner_id', filters.ownerId)
        if (filters.region) query = query.eq('region', filters.region)
        if (filters.rentalFrequency) query = query.eq('rental_frequency', filters.rentalFrequency)
        if (filters.currency) query = query.eq('currency', filters.currency.toUpperCase())
        if (filters.minPrice) query = query.gte('price', filters.minPrice)
        if (filters.maxPrice) query = query.lte('price', filters.maxPrice)
        if (filters.q) {
          query = query.or(`title.ilike.%${filters.q}%,city.ilike.%${filters.q}%,area.ilike.%${filters.q}%,gps_address.ilike.%${filters.q}%`)
        }
        if (filters.sortBy === 'price_asc') query = query.order('price', { ascending: true })
        else if (filters.sortBy === 'price_desc') query = query.order('price', { ascending: false })
        else if (filters.sortBy === 'oldest') query = query.order('created_at', { ascending: true })
        else if (filters.sortBy === 'views') query = query.order('views_count', { ascending: false })
        else query = query.order('created_at', { ascending: false })

        const { data, error } = await query
        if (error) throw error
        return (data || []) as Property[]
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') throw err
      }
    }

    const items = this.applyTestPropertyFilters(Array.from(this.properties.values()), filters)
    const withOwners = items.map((property) => this.attachOwner(property))
    return this.sortTestProperties(withOwners, filters.sortBy)
  }

  /**
   * Server-side paginated listing query. Supabase applies LIMIT/OFFSET and
   * returns an exact count so the API never needs to load every listing.
   */
  async listPropertiesPage(
    filters: PropertyFilters = {},
    pagination: { limit: number; offset: number } = { limit: 24, offset: 0 }
  ): Promise<{ items: Property[]; total: number }> {
    const client = getSupabaseClient()
    if (client) {
      try {
        let query = client.from('properties').select('*, profiles(*)', { count: 'exact' })
        if (filters.statuses) query = query.in('status', filters.statuses)
        else if (filters.status) query = query.eq('status', filters.status)
        if (filters.transactionType) query = query.eq('transaction_type', filters.transactionType)
        if (filters.propertyType) query = query.eq('property_type', filters.propertyType)
        if (filters.ownerId) query = query.eq('owner_id', filters.ownerId)
        if (filters.region) query = query.eq('region', filters.region)
        if (filters.rentalFrequency) query = query.eq('rental_frequency', filters.rentalFrequency)
        if (filters.currency) query = query.eq('currency', filters.currency.toUpperCase())
        if (filters.minPrice) query = query.gte('price', filters.minPrice)
        if (filters.maxPrice) query = query.lte('price', filters.maxPrice)
        if (filters.q) {
          query = query.or(`title.ilike.%${filters.q}%,city.ilike.%${filters.q}%,area.ilike.%${filters.q}%,gps_address.ilike.%${filters.q}%`)
        }
        if (filters.sortBy === 'price_asc') query = query.order('price', { ascending: true })
        else if (filters.sortBy === 'price_desc') query = query.order('price', { ascending: false })
        else if (filters.sortBy === 'oldest') query = query.order('created_at', { ascending: true })
        else if (filters.sortBy === 'views') query = query.order('views_count', { ascending: false })
        else query = query.order('created_at', { ascending: false })

        const from = Math.max(0, pagination.offset)
        const to = from + Math.max(1, pagination.limit) - 1
        const { data, count, error } = await query.range(from, to)
        if (error) throw error
        return { items: (data || []) as Property[], total: count || 0 }
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') throw err
      }
    }

    const filtered = this.applyTestPropertyFilters(Array.from(this.properties.values()), filters)
    const sorted = this.sortTestProperties(filtered, filters.sortBy)
    const offset = Math.max(0, pagination.offset)
    const limit = Math.max(1, pagination.limit)
    return {
      items: sorted.slice(offset, offset + limit).map((property) => this.attachOwner(property)),
      total: sorted.length,
    }
  }

  async getPropertyById(id: string): Promise<Property | null> {
    const client = getSupabaseClient()
    if (client) {
      try {
        const { data, error } = await client.from('properties').select('*, profiles(*)').eq('id', id).maybeSingle()
        if (error) throw error
        return data as Property | null
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') throw err
      }
    }

    const prop = this.properties.get(id)
    if (!prop) return null
    return this.attachOwner(prop)
  }

  async createProperty(property: Omit<Property, 'id' | 'created_at'>): Promise<Property> {
    const serverClient = getSupabaseClient()
    if (serverClient && process.env.NODE_ENV !== 'test') {
      const { profiles: _profiles, views_count: _viewsCount, ...payload } = property as Property
      const { data, error } = await serverClient.from('properties').insert(payload).select('*, profiles(*)').single()
      if (error) throw error
      return data as Property
    }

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
    const serverClient = getSupabaseClient()
    if (serverClient && process.env.NODE_ENV !== 'test') {
      const { id: _id, owner_id: _ownerId, created_at: _createdAt, profiles: _profiles, ...rest } = updates
      const safeUpdates = { ...rest, updated_at: new Date().toISOString() }
      const { data, error } = await serverClient.from('properties').update(safeUpdates).eq('id', id).select('*, profiles(*)').maybeSingle()
      if (error) throw error
      return data as Property | null
    }

    const existing = this.properties.get(id)
    if (!existing) return null

    const updated = { ...existing, ...updates, updated_at: new Date().toISOString() }
    this.properties.set(id, updated)

    const client = getSupabaseClient()
    if (client) {
      try {
        await client.from('properties').update(updated).eq('id', id)
      } catch (_) {}
    }

    return updated
  }

  async deleteProperty(id: string): Promise<boolean> {
    const serverClient = getSupabaseClient()
    if (serverClient && process.env.NODE_ENV !== 'test') {
      const { data, error } = await serverClient.from('properties').delete().eq('id', id).select('id')
      if (error) throw error
      return Boolean(data?.length)
    }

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
    const serverClient = getSupabaseClient()
    if (serverClient && process.env.NODE_ENV !== 'test') {
      const { data, error } = await serverClient.rpc('increment_property_views', { property_id: id })
      if (error) throw error
      return Number(data || 0)
    }

    const prop = this.properties.get(id)
    if (!prop) return 0
    prop.views_count = (prop.views_count || 0) + 1
    this.properties.set(id, prop)
    return prop.views_count
  }

  // --- PROPERTY STATUS HISTORY ---
  async recordPropertyStatusChange(
    entry: Omit<PropertyStatusHistory, 'id' | 'created_at'>
  ): Promise<PropertyStatusHistory> {
    const serverClient = getSupabaseClient()
    if (serverClient && process.env.NODE_ENV !== 'test') {
      const payload = {
        property_id: entry.property_id,
        from_status: entry.from_status,
        to_status: entry.to_status,
        // System identities in tests are not UUIDs; never attempt to write a
        // non-UUID into the uuid column.
        changed_by: isUuid(entry.changed_by) ? entry.changed_by : null,
        changed_by_email: entry.changed_by_email,
        reason: entry.reason,
      }
      const { data, error } = await serverClient
        .from('property_status_history')
        .insert(payload)
        .select()
        .single()
      if (error) throw error
      return data as PropertyStatusHistory
    }

    const newEntry: PropertyStatusHistory = {
      ...entry,
      id: `pstat-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      created_at: new Date().toISOString(),
    }
    this.propertyStatusHistory.push(newEntry)

    const client = getSupabaseClient()
    if (client) {
      try {
        await client.from('property_status_history').insert({
          property_id: newEntry.property_id,
          from_status: newEntry.from_status,
          to_status: newEntry.to_status,
          changed_by: isUuid(newEntry.changed_by) ? newEntry.changed_by : null,
          changed_by_email: newEntry.changed_by_email,
          reason: newEntry.reason,
        })
      } catch (_) {}
    }

    return newEntry
  }

  async listPropertyStatusHistory(propertyId: string): Promise<PropertyStatusHistory[]> {
    const client = getSupabaseClient()
    if (client) {
      try {
        const { data, error } = await client
          .from('property_status_history')
          .select('*')
          .eq('property_id', propertyId)
          .order('created_at', { ascending: true })
        if (error) throw error
        return (data || []) as PropertyStatusHistory[]
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') throw err
      }
    }
    return this.propertyStatusHistory
      .filter((entry) => entry.property_id === propertyId)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
  }

  // --- VIEWING REQUESTS ---
  async listViewingRequests(userId: string, role?: string): Promise<ViewingRequest[]> {
    const client = getSupabaseClient()
    if (client) {
      try {
        let query = client.from('viewing_requests').select('*, properties(*), profiles(*)')
        if (role === 'owner') query = query.eq('properties.owner_id', userId)
        else query = query.eq('user_id', userId)
        const { data, error } = await query
        if (error) throw error
        return data || []
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') throw err
      }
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

  /** Administrative view of a single account's viewing requests. */
  async listViewingRequestsForUser(userId: string): Promise<ViewingRequestSummary[]> {
    const client = getSupabaseClient()
    if (client) {
      try {
        const { data, error } = await client
          .from('viewing_requests')
          .select('id, status, created_at, properties(title, price)')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(50)
        if (error) throw error
        return data || []
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') throw err
      }
    }
    return Array.from(this.viewingRequests.values())
      .filter((viewing) => viewing.user_id === userId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 50)
      .map((viewing) => {
        const property = this.properties.get(viewing.property_id)
        return {
          id: viewing.id,
          status: viewing.status,
          created_at: viewing.created_at,
          properties: property ? [{ title: property.title, price: property.price }] : [],
        }
      })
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

    const serverClient = getSupabaseClient()
    if (serverClient && process.env.NODE_ENV !== 'test') {
      const { id: _id, created_at: _createdAt, properties: _properties, profiles: _profiles, ...payload } = newReq
      const { data, error } = await serverClient.from('viewing_requests').insert(payload).select('*, properties(*), profiles(*)').single()
      if (error) throw error
      return data as ViewingRequest
    }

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
        if (error) throw error
        return (data || []) as ViewingRequest[]
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') throw err
      }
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
        if (error) throw error
        return data as ViewingRequest | null
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') throw err
      }
    }
    return this.viewingRequests.get(id) || null
  }

  async updateViewingRequestStatus(id: string, status: ViewingRequest['status']): Promise<ViewingRequest | null> {    const existing = this.viewingRequests.get(id)
    const serverClient = getSupabaseClient()
    if (serverClient && process.env.NODE_ENV !== 'test') {
      const { data, error } = await serverClient.from('viewing_requests').update({ status }).eq('id', id).select('*, properties(*), profiles(*)').maybeSingle()
      if (error) throw error
      return data as ViewingRequest | null
    }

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
        if (propertyId) query = query.eq('property_id', propertyId)
        const { data, error } = await query.order('created_at', { ascending: true })
        if (error) throw error
        return (data || []) as Message[]
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') throw err
      }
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
        if (error) throw error
        return (data || []) as Message[]
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') throw err
      }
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

    const serverClient = getSupabaseClient()
    if (serverClient && process.env.NODE_ENV !== 'test') {
      const { id: _id, created_at: _createdAt, sender: _sender, receiver: _receiver, properties: _properties, ...payload } = newMsg
      const { data, error } = await serverClient.from('messages').insert(payload).select('*, properties(*)').single()
      if (error) throw error
      return data as Message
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
    const serverClient = getSupabaseClient()
    if (serverClient && process.env.NODE_ENV !== 'test') {
      const { error } = await serverClient.from('messages').update({ is_read: true }).eq('receiver_id', receiverId).eq('sender_id', senderId)
      if (error) throw error
      return
    }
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
        const { data, error } = await client.from('reviews').select('*').eq('reviewee_id', sellerId).order('created_at', { ascending: false })
        if (error) throw error
        return (data || []).map((row: any) => ({ ...row, seller_id: row.reviewee_id })) as Review[]
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') throw err
      }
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

    const serverClient = getSupabaseClient()
    if (serverClient && process.env.NODE_ENV !== 'test') {
      const { data, error } = await serverClient.from('reviews').insert({
        reviewee_id: newRev.seller_id,
        reviewer_id: newRev.reviewer_id,
        reviewer_name: newRev.reviewer_name || '',
        rating: newRev.rating,
        comment: newRev.comment,
      }).select().single()
      if (error) throw error
      return { ...data, seller_id: data.reviewee_id } as Review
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
        if (error) throw error
        return (data || []).map((d: any) => d.properties).filter(Boolean) as Property[]
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') throw err
      }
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
    const serverClient = getSupabaseClient()
    if (serverClient && process.env.NODE_ENV !== 'test') {
      const { data: existing, error: lookupError } = await serverClient.from('favorites').select('id').eq('user_id', userId).eq('property_id', propertyId).maybeSingle()
      if (lookupError) throw lookupError
      if (existing) {
        const { error } = await serverClient.from('favorites').delete().eq('user_id', userId).eq('property_id', propertyId)
        if (error) throw error
        return { isFavorited: false }
      }
      const { error } = await serverClient.from('favorites').insert({ user_id: userId, property_id: propertyId })
      if (error) throw error
      return { isFavorited: true }
    }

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
    const serverClient = getSupabaseClient()
    if (serverClient && process.env.NODE_ENV !== 'test') {
      const { id: _id, created_at: _createdAt, ...payload } = newLog
      const { data, error } = await serverClient.from('notification_logs').insert(payload).select().single()
      if (error) throw error
      return data as NotificationLog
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
        if (error) throw error
        return (data || []) as NotificationLog[]
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') throw err
      }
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
    const serverClient = getSupabaseClient()
    if (serverClient && process.env.NODE_ENV !== 'test') {
      const { id: _id, created_at: _createdAt, ...payload } = newLog
      // System events have no authenticated actor; never attempt to store a
      // non-UUID placeholder in the uuid column.
      const dbPayload = {
        ...payload,
        actor_id: isUuid(payload.actor_id) ? payload.actor_id : null,
      }
      const { data, error } = await serverClient.from('audit_logs').insert(dbPayload).select().single()
      if (error) throw error
      return data as AuditLog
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
        if (error) throw error
        return (data || []) as AuditLog[]
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') throw err
      }
    }
    return [...this.auditLogs]
  }

  // --- SETTINGS ---
  async getSettings(): Promise<PlatformSetting[]> {
    const client = getSupabaseClient()
    if (client) {
      try {
        const { data, error } = await client.from('platform_settings').select('*')
        if (error) throw error
        return (data || []) as PlatformSetting[]
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') throw err
      }
    }
    return Array.from(this.platformSettings.values())
  }

  async updateSetting(key: string, value: any): Promise<PlatformSetting> {
    const setting: PlatformSetting = {
      key,
      value,
      updated_at: new Date().toISOString(),
    }
    const serverClient = getSupabaseClient()
    if (serverClient && process.env.NODE_ENV !== 'test') {
      const { data, error } = await serverClient.from('platform_settings').upsert(setting).select().single()
      if (error) throw error
      return data as PlatformSetting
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

  // --- PASSWORD & CREDENTIAL MANAGEMENT ---
  async setPassword(userIdOrEmail: string, password: string): Promise<void> {
    if (process.env.NODE_ENV !== 'test') throw new Error('Local credentials are available only in tests.')
    const key = userIdOrEmail.trim().toLowerCase()
    this.passwords.set(key, hashPassword(password))
  }

  async hasPassword(userIdOrEmail: string): Promise<boolean> {
    if (process.env.NODE_ENV !== 'test') return false
    return this.passwords.has(userIdOrEmail.trim().toLowerCase())
  }

  async verifyPassword(userIdOrEmail: string, password: string): Promise<boolean> {
    if (process.env.NODE_ENV !== 'test') return false
    if (!password || typeof password !== 'string' || password.trim() === '') {
      return false
    }
    const key = userIdOrEmail.trim().toLowerCase()
    const stored = this.passwords.get(key)
    if (!stored) return false
    return verifyPasswordHash(password, stored)
  }

}

export const dataStore = new DataStore()
