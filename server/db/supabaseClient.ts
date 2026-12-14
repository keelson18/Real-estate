import { createClient, SupabaseClient } from '@supabase/supabase-js'
import { AppError } from '../utils/AppError'

let supabaseServerClient: SupabaseClient | null = null
let supabaseOnline = false
let lastCheckTime = 0
let checkingPromise: Promise<boolean> | null = null

export function getSupabaseServerUrl(): string {
  return process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
}

export function getSupabaseApiKeyHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = { apikey: apiKey }
  if (!apiKey.startsWith('sb_publishable_') && !apiKey.startsWith('sb_secret_')) {
    headers.Authorization = `Bearer ${apiKey}`
  }
  return headers
}

export function getRawSupabaseClient(): SupabaseClient | null {
  if (supabaseServerClient) return supabaseServerClient

  const supabaseUrl = getSupabaseServerUrl()
  // The server adapter executes authorization after validating the caller's
  // Supabase JWT. Keep this privileged key server-only; never use VITE_ names.
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''

  if (supabaseUrl && supabaseKey && !supabaseUrl.includes('placeholder')) {
    try {
      supabaseServerClient = createClient(supabaseUrl, supabaseKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      })
      console.log('Supabase client initialized for:', supabaseUrl)
    } catch (err) {
    console.warn('Supabase client initialization notice:', err)
    }
  }

  return supabaseServerClient
}

/**
 * Reachability check with a timeout that accommodates slower Supabase responses.
 */
export async function checkSupabaseReachability(): Promise<boolean> {
  const supabaseUrl = getSupabaseServerUrl()
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''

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
      const timeoutId = setTimeout(() => controller.abort(), 10000)
      let res: Response
      try {
        res = await fetch(`${supabaseUrl}/rest/v1/`, {
          headers: getSupabaseApiKeyHeaders(supabaseKey),
          signal: controller.signal,
        })
      } finally {
        clearTimeout(timeoutId)
      }
      supabaseOnline = res.ok
      if (supabaseOnline) {
        console.log('Supabase database is reachable')
      } else {
        console.warn(`Supabase reachability check returned HTTP ${res.status}`)
      }
    } catch (error) {
      supabaseOnline = false
      console.warn('Supabase reachability check failed:', error instanceof Error ? error.message : error)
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
  if (!client) {
    if (process.env.NODE_ENV === 'test') return null
    throw new Error('Supabase server client is unavailable. Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.')
  }

  if (requireOnline && !supabaseOnline) {
    if (process.env.NODE_ENV === 'test') return null
    throw new AppError(
      'Database unavailable. Verify that SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are active and belong to the same Supabase project.',
      503,
      'SUPABASE_UNAVAILABLE'
    )
  }

  return client
}

export function validateSupabaseServerConfig(): void {
  if (!getSupabaseServerUrl()) {
    throw new Error('SUPABASE_URL is required for server database access.')
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required for server database access. Configure it in the server secret manager.')
  }
}
