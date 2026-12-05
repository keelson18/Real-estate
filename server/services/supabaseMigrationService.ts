import { getSupabaseClient } from '../db/supabaseClient'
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
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || ''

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
    let connectionMessage = 'Supabase did not respond to the connection probe; table checks were skipped.'

    if (!client || !url || !key) {
      return {
        connected: false,
        url: url || null,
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
        connected = pingRes.ok
        if (!connected) {
          connectionMessage = pingRes.status === 401 || pingRes.status === 403
            ? `Supabase rejected the configured API key (HTTP ${pingRes.status}). Verify that the URL and key belong to the same project.`
            : `Supabase connection probe returned HTTP ${pingRes.status}; table checks were skipped.`
        }
      } finally {
        clearTimeout(timeoutId)
      }
    } catch (err: any) {
      connected = false
      latencyMs = Date.now() - startTime
      connectionMessage = err?.name === 'AbortError'
        ? `Supabase connection probe timed out after ${PROBE_TIMEOUT_MS}ms; table checks were skipped.`
        : 'Supabase did not respond to the connection probe; table checks were skipped.'
    }

    // Skip per-table probing entirely when the endpoint is unreachable
    if (!connected) {
      return {
        connected: false,
        url,
        latencyMs,
        tables: {},
        allTablesReady: false,
        message: connectionMessage,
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
      latencyMs,
      tables: tableStatus,
      allTablesReady: allReady,
      sqlEditorUrl: projectId ? `https://supabase.com/dashboard/project/${projectId}/sql/new` : '',
    }
  }

}

export const supabaseMigrationService = new SupabaseMigrationService()
