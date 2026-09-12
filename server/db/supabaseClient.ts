import { createClient, SupabaseClient } from '@supabase/supabase-js'

let supabaseServerClient: SupabaseClient | null = null
let supabaseOnline = false
let lastCheckTime = 0
let checkingPromise: Promise<boolean> | null = null

export function getRawSupabaseClient(): SupabaseClient | null {
  if (supabaseServerClient) return supabaseServerClient

  const supabaseUrl = process.env.VITE_SUPABASE_URL || 
                      process.env.SUPABASE_URL || 
                      ''

  const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 
                      process.env.VITE_SUPABASE_ANON_KEY || 
                      process.env.SUPABASE_SERVICE_ROLE_KEY || 
                      process.env.SUPABASE_ANON_KEY || 
                      ''

  if (supabaseUrl && supabaseKey && !supabaseUrl.includes('placeholder')) {
    try {
      supabaseServerClient = createClient(supabaseUrl, supabaseKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      })
      console.log('[Tier 3: Data Layer] Initialized Supabase client instance for:', supabaseUrl)
    } catch (err) {
      console.warn('[Tier 3: Data Layer] Supabase client initialization notice:', err)
    }
  }

  return supabaseServerClient
}

/**
 * Fast non-blocking reachability check with a short 1.2s timeout
 */
export async function checkSupabaseReachability(): Promise<boolean> {
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || ''
  const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''

  if (!supabaseUrl || !supabaseKey || supabaseUrl.includes('placeholder')) {
    supabaseOnline = false
    return false
  }

  const now = Date.now()
  // Throttle checks: if offline, check at most once every 60s; if online, check at most every 2 mins
  if (now - lastCheckTime < (supabaseOnline ? 120000 : 60000)) {
    return supabaseOnline
  }

  if (checkingPromise) return checkingPromise

  checkingPromise = (async () => {
    lastCheckTime = Date.now()
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 1200)
      const res = await fetch(`${supabaseUrl}/rest/v1/`, {
        headers: { apikey: supabaseKey },
        signal: controller.signal,
      })
      clearTimeout(timeoutId)
      supabaseOnline = res.status < 500
      if (supabaseOnline) {
        console.log('[Tier 3: Data Layer] Remote Supabase database is ONLINE & REACHABLE')
      }
    } catch (_) {
      supabaseOnline = false
    } finally {
      checkingPromise = null
    }
    return supabaseOnline
  })()

  return checkingPromise
}

export function isSupabaseOnline(): boolean {
  return supabaseOnline
}

/**
 * Returns the Supabase client only if the remote database is online and reachable.
 * If requireOnline is false, returns the raw client (used for diagnostic checks/migrations).
 */
export function getSupabaseClient(requireOnline = true): SupabaseClient | null {
  const client = getRawSupabaseClient()
  if (!client) return null

  if (requireOnline && !supabaseOnline) {
    // Avoid blocking requests with long timeouts when remote instance is sleeping/unreachable
    return null
  }

  return client
}
