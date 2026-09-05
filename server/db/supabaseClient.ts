import { createClient, SupabaseClient } from '@supabase/supabase-js'

let supabaseServerClient: SupabaseClient | null = null

export function getSupabaseClient(): SupabaseClient | null {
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
      console.log('[Tier 3: Data Layer] Connected to remote Supabase database instance:', supabaseUrl)
    } catch (err) {
      console.warn('[Tier 3: Data Layer] Remote Supabase client initialization notice:', err)
    }
  }

  return supabaseServerClient
}
