import { createClient } from '@supabase/supabase-js'

/**
 * Supabase Client Initialization Utility
 * 
 * Initializes database communication using the environment variables declared in .env.example:
 * - VITE_SUPABASE_URL
 * - VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY)
 */

const supabaseUrl = 
  import.meta.env.VITE_SUPABASE_URL || 
  import.meta.env.SUPABASE_URL || 
  ''

const supabasePublishableKey = 
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 
  import.meta.env.VITE_SUPABASE_ANON_KEY || 
  import.meta.env.SUPABASE_PUBLISHABLE_KEY || 
  ''

export const isSupabaseConfigured = Boolean(
  supabaseUrl && 
  supabasePublishableKey && 
  !supabaseUrl.includes('placeholder')
)

/**
 * Main initialized Supabase client for frontend database operations,
 * auth state, real-time channels, and storage interactions.
 */
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      db: {
        schema: 'public',
      },
    })
  : null


export const STORAGE_BUCKET = 'property-images'

/**
 * Returns configuration metadata regarding current Supabase connection
 */
export function getSupabaseConfig() {
  return {
    url: supabaseUrl,
    hasKey: Boolean(supabasePublishableKey && !supabasePublishableKey.includes('placeholder')),
    bucket: STORAGE_BUCKET,
    isCustomConfigured: Boolean(import.meta.env.VITE_SUPABASE_URL),
  }
}

/**
 * Checks connectivity to the Supabase backend
 */
export async function checkSupabaseHealth() {
  if (!supabase) {
    return {
      connected: false,
      reachable: false,
      latencyMs: 0,
      tableExists: false,
      error: 'Supabase credentials not configured in environment',
    }
  }

  const start = performance.now()
  try {
    const { data, error } = await supabase
      .from('properties')
      .select('id')
      .limit(1)

    const latencyMs = Math.round(performance.now() - start)

    if (error) {
      // If table doesn't exist yet or permission denied, client is still reachable
      return {
        connected: true,
        reachable: true,
        latencyMs,
        tableExists: false,
        error: error.message,
      }
    }

    return {
      connected: true,
      reachable: true,
      latencyMs,
      tableExists: true,
      sampleCount: data?.length ?? 0,
    }
  } catch (err) {
    return {
      connected: false,
      reachable: false,
      latencyMs: Math.round(performance.now() - start),
      tableExists: false,
      error: err instanceof Error ? err.message : String(err),
    }
  }
}

/**
 * Direct Supabase database query helper to fetch properties with rich filters.
 * Retrieves all essential card details: title, description, price, transaction_type,
 * property_type, area, city, images, size, rooms, status, is_verified, and profiles.
 *
 * @param {Object} filters
 * @param {string} [filters.status] - 'draft' | 'pending' | 'available' | 'reserved' | 'sold' | 'rented' | 'archived'
 * @param {string} [filters.transactionType] - 'sale' | 'rent' | 'lease' | 'short_let'
 * @param {string} [filters.propertyType] - 'house' | 'apartment' | 'land' | 'shop' | 'office' | 'warehouse' | 'commercial' | 'mixed_use'
 * @param {number} [filters.minPrice] - Minimum price threshold
 * @param {number} [filters.maxPrice] - Maximum price threshold
 * @param {string} [filters.city] - City filter
 * @param {string} [filters.region] - Ghana region name
 * @param {string} [filters.rentalFrequency] - 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'semi_annual' | 'annual'
 * @param {string} [filters.currency] - ISO currency code, e.g. GHS
 * @param {string} [filters.q] - Search query matching title, city, area, GPS address
 * @param {string} [filters.ownerId] - Filter by specific owner ID
 * @param {string} [filters.sortBy] - 'newest' | 'price_asc' | 'price_desc'
 * @param {number} [filters.limit] - Max records to return
 * @param {number} [filters.offset] - Pagination offset
 * @returns {Promise<{ data: Array, count: number, error: any }>}
 */
export async function fetchPropertiesFromDb(filters = {}) {
  if (!supabase) {
    return { data: null, count: 0, error: new Error('Supabase client not configured') }
  }

  try {
    let query = supabase
      .from('properties')
      .select('*, profiles:profiles!properties_owner_id_profiles_fkey(id, name, email, role, avg_rating, review_count, avatar_url)', { count: 'exact' })

    if (filters.status) {
      query = query.eq('status', filters.status)
    }

    if (filters.transactionType) {
      query = query.eq('transaction_type', filters.transactionType)
    }

    if (filters.propertyType) {
      query = query.eq('property_type', filters.propertyType)
    }

    if (filters.ownerId) {
      query = query.eq('owner_id', filters.ownerId)
    }

    if (filters.city) {
      query = query.ilike('city', `%${filters.city}%`)
    }

    if (filters.region) {
      query = query.eq('region', filters.region)
    }

    if (filters.rentalFrequency) {
      query = query.eq('rental_frequency', filters.rentalFrequency)
    }

    if (filters.currency) {
      query = query.eq('currency', String(filters.currency).toUpperCase())
    }

    if (filters.minPrice !== undefined && filters.minPrice !== null && filters.minPrice !== '') {
      query = query.gte('price', Number(filters.minPrice))
    }

    if (filters.maxPrice !== undefined && filters.maxPrice !== null && filters.maxPrice !== '') {
      query = query.lte('price', Number(filters.maxPrice))
    }

    if (filters.q && filters.q.trim()) {
      const term = filters.q.trim()
      query = query.or(`title.ilike.%${term}%,city.ilike.%${term}%,area.ilike.%${term}%,gps_address.ilike.%${term}%`)
    }

    // Sorting
    if (filters.sortBy === 'price_asc') {
      query = query.order('price', { ascending: true })
    } else if (filters.sortBy === 'price_desc') {
      query = query.order('price', { ascending: false })
    } else {
      query = query.order('created_at', { ascending: false })
    }

    // Pagination
    if (filters.limit) {
      const from = filters.offset || 0
      const to = from + filters.limit - 1
      query = query.range(from, to)
    }

    const { data, count, error } = await query

    if (error) {
      console.warn('Remote query response note:', error.message)
      return { data: null, count: 0, error }
    }

    return { data: data || [], count: count || 0, error: null }
  } catch (err) {
    console.error('Exception executing query:', err)
    return { data: null, count: 0, error: err }
  }
}

/**
 * Direct Supabase database query helper to fetch a single property by ID
 */
export async function fetchPropertyByIdFromDb(id) {
  if (!supabase) {
    return { data: null, error: new Error('Supabase client not configured') }
  }

  try {
    const { data, error } = await supabase
      .from('properties')
      .select('*, profiles:profiles!properties_owner_id_profiles_fkey(id, name, email, role, avg_rating, review_count, avatar_url, phone)')
      .eq('id', id)
      .single()

    if (error) {
      return { data: null, error }
    }
    return { data, error: null }
  } catch (err) {
    return { data: null, error: err }
  }
}

/**
 * Direct Supabase database query helper to fetch favorites for a user
 */
export async function fetchFavoritesFromDb(userId) {
  if (!supabase) {
    return { data: null, error: new Error('Supabase client not configured') }
  }

  try {
    const { data, error } = await supabase
      .from('favorites')
      .select('*, properties(*, profiles:profiles!properties_owner_id_profiles_fkey(id, name, avg_rating, review_count))')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    if (error) {
      return { data: null, error }
    }
    return { data: data || [], error: null }
  } catch (err) {
    return { data: null, error: err }
  }
}

/**
 * Converts a storage image path or external URL to a fully qualified public URL
 */
export function getImageUrl(pathOrUrl) {
  if (!pathOrUrl) {
    return 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80'
  }
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://') || pathOrUrl.startsWith('data:')) {
    return pathOrUrl
  }
  try {
    if (!supabase) return pathOrUrl
    const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(pathOrUrl)
    return data?.publicUrl || pathOrUrl
  } catch (_) {
    return pathOrUrl
  }
}

/**
 * Formats a phone number for direct WhatsApp messaging
 */
export function whatsappHref(phone, message) {
  if (!phone) return '#'
  const digits = phone.replace(/\D/g, '')
  return `https://wa.me/${digits}?text=${encodeURIComponent(message || 'Hello, I am interested in your property on XProperty.')}`
}

/**
 * Uploads a property image to Supabase Storage
 */
export async function uploadPropertyImage(file, path) {
  if (!supabase) {
    throw new Error('Supabase Storage is not configured in .env')
  }
  const filePath = path || `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true,
    })

  if (error) throw error
  return getImageUrl(data.path)
}

export default supabase
