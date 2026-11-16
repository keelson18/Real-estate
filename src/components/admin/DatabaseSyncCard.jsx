import { useState } from 'react'
import {
  Database, RefreshCw, UploadCloud, CheckCircle2, XCircle, AlertTriangle,
} from 'lucide-react'
import { adminApi } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import { formatDateTime } from '../../lib/format'
import ConfirmModal from '../ConfirmModal'

/**
 * Database connectivity and dataset synchronisation.
 * States are only shown after an explicit check or sync request, so nothing here
 * is inferred while the operation has not actually run.
 */
export default function DatabaseSyncCard() {
  const { success, error: toastError } = useToast()
  const [checking, setChecking] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [status, setStatus] = useState(null)
  const [lastSync, setLastSync] = useState(null)
  const [confirmSync, setConfirmSync] = useState(false)

  const checkConnection = async () => {
    setChecking(true)
    setStatus(null)
    try {
      const data = await adminApi.getSupabaseStatus()
      setStatus(data)
      if (!data?.connected) {
        toastError(data?.message || 'Supabase is not reachable right now.')
      }
    } catch (err) {
      setStatus({ connected: false, message: err.message })
      toastError(err.message || 'Connection check failed')
    } finally {
      setChecking(false)
    }
  }

  const runSync = async () => {
    setConfirmSync(false)
    setSyncing(true)
    try {
      const result = await adminApi.migrateSupabase()
      setLastSync({ ...result, ranAt: new Date().toISOString() })
      if (result?.success) {
        success(`Seed data synced: ${result.totalSucceeded}/${result.totalAttempted} records`)
      } else {
        toastError('Sync finished without writing any records. Check the connection status.')
      }
    } catch (err) {
      setLastSync({ error: err.message || 'Sync failed', ranAt: new Date().toISOString() })
      toastError(err.message || 'Sync failed')
    } finally {
      setSyncing(false)
    }
  }

  const tableEntries = status?.tables ? Object.entries(status.tables) : []
  const readyTables = tableEntries.filter(([, value]) => value?.exists).length

  return (
    <section className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 transition-colors">
      <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-neutral-100 dark:border-neutral-800 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-neutral-900 dark:text-white">Database connectivity</h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Check the remote connection and copy the built-in demo dataset
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={checkConnection}
            disabled={checking}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-50 transition min-h-[36px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Checking…' : 'Check connection'}
          </button>
          <button
            type="button"
            onClick={() => setConfirmSync(true)}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-800 dark:hover:bg-neutral-700 disabled:opacity-50 text-white transition min-h-[36px]"
          >
            <UploadCloud className={`w-3.5 h-3.5 ${syncing ? 'animate-pulse' : ''}`} />
            {syncing ? 'Syncing…' : 'Sync demo dataset'}
          </button>
        </div>
      </div>

      <div className="px-5 py-4 space-y-4">
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          The sync writes the built-in demo records (profiles, properties, reviews, settings,
          notification and audit logs) to Supabase. Schema changes are applied separately from
          the versioned SQL files in <code className="px-1 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800">supabase/migrations</code>.
        </p>

        {status && (
          <div className="rounded-xl border border-neutral-100 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-800/40 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold">
              {status.connected
                ? <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                : <XCircle className="w-4 h-4 text-red-500" />}
              <span className="text-neutral-800 dark:text-neutral-200">
                {status.connected ? 'Connected' : 'Not connected'}
              </span>
              {status.latencyMs !== undefined && status.connected && (
                <span className="text-xs font-normal text-neutral-500 dark:text-neutral-400">
                  {status.latencyMs} ms
                </span>
              )}
            </div>
            {status.message && (
              <p className="text-xs text-neutral-500 dark:text-neutral-400">{status.message}</p>
            )}
            {status.url && (
              <p className="text-xs text-neutral-500 dark:text-neutral-400 break-all">
                Project: {status.url}
              </p>
            )}
            {tableEntries.length > 0 && (
              <div className="text-xs text-neutral-600 dark:text-neutral-300">
                {readyTables}/{tableEntries.length} expected tables reachable
                <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1">
                  {tableEntries.map(([name, value]) => (
                    <div key={name} className="flex items-center justify-between gap-2">
                      <span className="truncate">{name}</span>
                      <span className={value?.exists ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                        {value?.exists ? `${value.rowCount ?? 0} rows` : 'unavailable'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {lastSync && (
          <div className="rounded-xl border border-neutral-100 dark:border-neutral-800 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-neutral-800 dark:text-neutral-200">
              {lastSync.error
                ? <AlertTriangle className="w-4 h-4 text-amber-500" />
                : <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
              Last sync attempt · {formatDateTime(lastSync.ranAt)}
            </div>
            {lastSync.error ? (
              <p className="text-xs text-red-600 dark:text-red-400 mt-1">{lastSync.error}</p>
            ) : (
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                {lastSync.totalSucceeded}/{lastSync.totalAttempted} records written.
              </p>
            )}
            {lastSync.report && (
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-neutral-600 dark:text-neutral-300">
                {Object.entries(lastSync.report).map(([table, entry]) => (
                  <div key={table} className="flex items-center justify-between gap-2">
                    <span className="truncate">{table}</span>
                    <span className={entry.error ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}>
                      {entry.error ? 'failed' : `${entry.succeeded}/${entry.attempted}`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {confirmSync && (
        <ConfirmModal
          title="Sync demo dataset to Supabase?"
          message="This upserts the built-in demo records into the configured Supabase project. Existing rows with the same identifiers are overwritten."
          confirmLabel="Yes, sync now"
          danger={false}
          onConfirm={runSync}
          onCancel={() => setConfirmSync(false)}
        />
      )}
    </section>
  )
}
