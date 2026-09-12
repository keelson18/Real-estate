import { getSupabaseClient } from '../db/supabaseClient'
import {
  initialProfiles,
  initialProperties,
  initialReviews,
  initialPlatformSettings,
  initialNotificationLogs,
  initialAuditLogs,
} from '../db/seedData'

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
      // Test basic connectivity via ping
      const pingRes = await fetch(`${url}/rest/v1/`, {
        headers: {
          'apikey': key,
          'Authorization': `Bearer ${key}`,
        },
      })
      latencyMs = Date.now() - startTime
      connected = pingRes.status < 500
    } catch (err: any) {
      connected = false
      latencyMs = Date.now() - startTime
    }

    // Inspect each table
    let allReady = true
    for (const name of tableNames) {
      try {
        const { data, error, count } = await client
          .from(name)
          .select('*', { count: 'exact', head: true })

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

    const migrationReport: Record<string, { attempted: number; succeeded: number; error?: string }> = {}

    // 1. Profiles
    try {
      const { data, error } = await client
        .from('profiles')
        .upsert(initialProfiles, { onConflict: 'id' })
        .select()
      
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
      const { data, error } = await client
        .from('properties')
        .upsert(sanitizedProperties, { onConflict: 'id' })
        .select()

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
      const { data, error } = await client
        .from('reviews')
        .upsert(initialReviews, { onConflict: 'id' })
        .select()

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
      const { data, error } = await client
        .from('platform_settings')
        .upsert(initialPlatformSettings, { onConflict: 'key' })
        .select()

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
      const { data, error } = await client
        .from('notification_logs')
        .upsert(initialNotificationLogs, { onConflict: 'id' })
        .select()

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
      const { data, error } = await client
        .from('audit_logs')
        .upsert(initialAuditLogs, { onConflict: 'id' })
        .select()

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
