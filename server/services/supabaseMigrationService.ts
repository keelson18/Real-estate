import { getSupabaseClient } from '../db/supabaseClient'
import {
  initialProfiles,
  initialProperties,
  initialReviews,
  initialPlatformSettings,
  initialNotificationLogs,
  initialAuditLogs,
} from '../db/seedData'

const PROBE_TIMEOUT_MS = 3000
const TABLE_PROBE_TIMEOUT_MS = 2500

function withTimeout<T>(promise: PromiseLike<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs)
    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      }
    )
  })
}

export class SupabaseMigrationService {
  async getStatus() {
    const client = getSupabaseClient(false)
    const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || ''
    const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || ''

    const tableNames = [
      'profiles',
      'properties',
      'reviews',
      'viewing_requests',
      'messages',
      'favorites',
      'platform_settings',
      'notification_logs',
      'audit_logs',
    ]

    const startTime = Date.now()
    const tableStatus: Record<string, { exists: boolean; rowCount: number; error?: string }> = {}

    let connected = false
    let latencyMs = 0

    if (!client || !url || !key) {
      return {
        connected: false,
        url: url || null,
        keyPreview: key ? `${key.substring(0, 10)}...${key.substring(key.length - 6)}` : 'not_configured',
        latencyMs: 0,
        tables: {},
        allTablesReady: false,
        message: 'Supabase credentials are not configured in environment variables (.env)',
      }
    }

    try {
      // Bound the connectivity probe so an unreachable host cannot stall the request
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS)
      try {
        const pingRes = await fetch(`${url}/rest/v1/`, {
          headers: {
            'apikey': key,
            'Authorization': `Bearer ${key}`,
          },
          signal: controller.signal,
        })
        latencyMs = Date.now() - startTime
        connected = pingRes.status < 500
      } finally {
        clearTimeout(timeoutId)
      }
    } catch (err: any) {
      connected = false
      latencyMs = Date.now() - startTime
    }

    // Skip per-table probing entirely when the endpoint is unreachable
    if (!connected) {
      return {
        connected: false,
        url,
        keyPreview: key ? `${key.substring(0, 14)}...${key.substring(key.length - 6)}` : 'not_configured',
        latencyMs,
        tables: {},
        allTablesReady: false,
        message: 'Supabase did not respond to the connection probe; table checks were skipped.',
      }
    }

    // Inspect each table
    let allReady = true
    for (const name of tableNames) {
      try {
        const { data, error, count } = await withTimeout(
          client.from(name).select('*', { count: 'exact', head: true }),
          TABLE_PROBE_TIMEOUT_MS,
          `Table check for "${name}"`
        )

        if (error) {
          allReady = false
          tableStatus[name] = {
            exists: false,
            rowCount: 0,
            error: error.message,
          }
        } else {
          tableStatus[name] = {
            exists: true,
            rowCount: count ?? 0,
          }
        }
      } catch (err: any) {
        allReady = false
        tableStatus[name] = {
          exists: false,
          rowCount: 0,
          error: err.message || 'Inspection failed',
        }
      }
    }

    const projectId = url ? url.replace('https://', '').split('.')[0] : ''

    return {
      connected,
      url,
      keyPreview: key ? `${key.substring(0, 14)}...${key.substring(key.length - 6)}` : 'not_configured',
      latencyMs,
      tables: tableStatus,
      allTablesReady: allReady,
      sqlEditorUrl: projectId ? `https://supabase.com/dashboard/project/${projectId}/sql/new` : '',
    }
  }

  async migrateAll() {
    const client = getSupabaseClient(false)
    if (!client) {
      throw new Error('Supabase client is not available. Please check environment configuration.')
    }

    // Fail fast with an actionable message instead of attempting each table write
    const status = await this.getStatus()
    if (!status.connected) {
      throw new Error(status.message || 'Supabase is not reachable; no records were written.')
    }

    const migrationReport: Record<string, { attempted: number; succeeded: number; error?: string }> = {}

    // 1. Profiles
    try {
      const { data, error } = await withTimeout(
        client.from('profiles').upsert(initialProfiles, { onConflict: 'id' }).select(),
        8000,
        'Profile sync'
      )
      
      migrationReport.profiles = {
        attempted: initialProfiles.length,
        succeeded: error ? 0 : (data?.length || initialProfiles.length),
        error: error?.message,
      }
    } catch (err: any) {
      migrationReport.profiles = { attempted: initialProfiles.length, succeeded: 0, error: err.message }
    }

    // 2. Properties
    try {
      const sanitizedProperties = initialProperties.map(p => {
        const { profiles, ...rest } = p
        return rest
      })
      const { data, error } = await withTimeout(
        client.from('properties').upsert(sanitizedProperties, { onConflict: 'id' }).select(),
        8000,
        'Property sync'
      )

      migrationReport.properties = {
        attempted: sanitizedProperties.length,
        succeeded: error ? 0 : (data?.length || sanitizedProperties.length),
        error: error?.message,
      }
    } catch (err: any) {
      migrationReport.properties = { attempted: initialProperties.length, succeeded: 0, error: err.message }
    }

    // 3. Reviews
    try {
      const { data, error } = await withTimeout(
        client.from('reviews').upsert(initialReviews, { onConflict: 'id' }).select(),
        8000,
        'Review sync'
      )

      migrationReport.reviews = {
        attempted: initialReviews.length,
        succeeded: error ? 0 : (data?.length || initialReviews.length),
        error: error?.message,
      }
    } catch (err: any) {
      migrationReport.reviews = { attempted: initialReviews.length, succeeded: 0, error: err.message }
    }

    // 4. Platform Settings
    try {
      const { data, error } = await withTimeout(
        client.from('platform_settings').upsert(initialPlatformSettings, { onConflict: 'key' }).select(),
        8000,
        'Platform settings sync'
      )

      migrationReport.platform_settings = {
        attempted: initialPlatformSettings.length,
        succeeded: error ? 0 : (data?.length || initialPlatformSettings.length),
        error: error?.message,
      }
    } catch (err: any) {
      migrationReport.platform_settings = { attempted: initialPlatformSettings.length, succeeded: 0, error: err.message }
    }

    // 5. Notification Logs
    try {
      const { data, error } = await withTimeout(
        client.from('notification_logs').upsert(initialNotificationLogs, { onConflict: 'id' }).select(),
        8000,
        'Notification sync'
      )

      migrationReport.notification_logs = {
        attempted: initialNotificationLogs.length,
        succeeded: error ? 0 : (data?.length || initialNotificationLogs.length),
        error: error?.message,
      }
    } catch (err: any) {
      migrationReport.notification_logs = { attempted: initialNotificationLogs.length, succeeded: 0, error: err.message }
    }

    // 6. Audit Logs
    try {
      const { data, error } = await withTimeout(
        client.from('audit_logs').upsert(initialAuditLogs, { onConflict: 'id' }).select(),
        8000,
        'Audit log sync'
      )

      migrationReport.audit_logs = {
        attempted: initialAuditLogs.length,
        succeeded: error ? 0 : (data?.length || initialAuditLogs.length),
        error: error?.message,
      }
    } catch (err: any) {
      migrationReport.audit_logs = { attempted: initialAuditLogs.length, succeeded: 0, error: err.message }
    }

    const totalAttempted = Object.values(migrationReport).reduce((acc, curr) => acc + curr.attempted, 0)
    const totalSucceeded = Object.values(migrationReport).reduce((acc, curr) => acc + curr.succeeded, 0)

    return {
      success: totalSucceeded > 0,
      totalAttempted,
      totalSucceeded,
      timestamp: new Date().toISOString(),
      report: migrationReport,
    }
  }
}

export const supabaseMigrationService = new SupabaseMigrationService()
