import { useCallback, useEffect, useState } from 'react'
import {
  RefreshCw, CheckCircle2, AlertTriangle, Database, Mail, ShieldCheck, Server,
} from 'lucide-react'
import { adminApi } from '../../services/api'
import { formatDateTime, relativeTime } from '../../lib/format'

function StatusRow({ icon: Icon, label, value, detail, tone = 'ok' }) {
  const toneClass = tone === 'warn'
    ? 'text-amber-600 dark:text-amber-400'
    : tone === 'muted'
      ? 'text-neutral-500 dark:text-neutral-400'
      : 'text-emerald-600 dark:text-emerald-400'

  return (
    <div className="flex items-start gap-3 py-3 border-b border-neutral-100 dark:border-neutral-800 last:border-0">
      <div className="w-8 h-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 flex items-center justify-center shrink-0">
        <Icon className="w-4 h-4" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-neutral-800 dark:text-neutral-200">{label}</span>
          <span className={`text-sm font-semibold ${toneClass}`}>{value}</span>
        </div>
        {detail && (
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">{detail}</p>
        )}
      </div>
    </div>
  )
}

/**
 * Read-only runtime status reported by the server. Every value comes from the
 * server itself (no client-side probing or inferred states).
 */
export default function SystemStatusCard() {
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setStatus(await adminApi.getSystemStatus())
    } catch (err) {
      setError(err.message || 'Unable to read system status')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const dataStore = status?.dataStore
  const email = status?.email
  const auth = status?.auth
  const runtime = status?.runtime
  const records = status?.records

  const storageValue = !dataStore
    ? '—'
    : dataStore.remoteConnected
      ? 'Supabase PostgreSQL'
      : 'Local data store'

  const storageDetail = !dataStore
    ? ''
    : dataStore.remoteConnected
      ? 'Remote database connection is active.'
      : dataStore.remoteConfigured
        ? 'Supabase is configured but currently unreachable — requests are served from the local store.'
        : 'No Supabase credentials configured — requests are served from the local store.'

  const emailValue = !email
    ? '—'
    : email.provider === 'resend'
      ? 'Resend'
      : email.provider === 'smtp'
        ? 'SMTP'
        : 'Not configured'

  const emailDetail = !email
    ? ''
    : email.provider === 'resend' || email.provider === 'smtp'
      ? 'Verification emails are delivered through the configured provider.'
      : 'Verification codes are not emailed; delivery falls back to the local preview flow.'

  return (
    <section className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 transition-colors">
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-neutral-100 dark:border-neutral-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <Server className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-neutral-900 dark:text-white">System status</h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Reported by the server at request time
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-50 transition min-h-[36px]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="px-5 py-2">
        {loading && !status ? (
          <div className="space-y-3 py-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-10 rounded-lg bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="flex items-start gap-2 py-4 text-sm text-red-600 dark:text-red-400">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : status ? (
          <>
            <StatusRow
              icon={Database}
              label="Data storage"
              value={storageValue}
              detail={storageDetail}
              tone={dataStore?.remoteConnected ? 'ok' : 'warn'}
            />
            <StatusRow
              icon={Mail}
              label="Email delivery"
              value={emailValue}
              detail={emailDetail}
              tone={email?.providerConfigured ? 'ok' : 'warn'}
            />
            <StatusRow
              icon={ShieldCheck}
              label="Sessions"
              value={`${auth?.tokenTtlDays ?? 7}-day signed tokens`}
              detail={
                auth?.signingSecretConfigured
                  ? `Signing secret configured. Verification codes ${auth?.otpPreviewEnabled ? 'are' : 'are not'} returned in API responses.`
                  : 'No signing secret configured — an ephemeral key is used and sessions end when the server restarts.'
              }
              tone={auth?.signingSecretConfigured ? 'ok' : 'warn'}
            />
            <StatusRow
              icon={Server}
              label="Runtime"
              value={runtime?.environment || '—'}
              detail={`Node ${runtime?.nodeVersion || '—'} · up ${Math.floor((runtime?.uptimeSeconds || 0) / 60)}m · checked ${relativeTime(runtime?.serverTime)}`}
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-4">
              {[
                { label: 'Properties', value: records?.properties },
                { label: 'Users', value: records?.users },
                { label: 'Notifications', value: records?.notifications },
                { label: 'Settings', value: records?.settings },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-neutral-100 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-800/40 px-3 py-2">
                  <div className="text-lg font-bold text-neutral-900 dark:text-white">{item.value ?? 0}</div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400">{item.label}</div>
                </div>
              ))}
            </div>
            {status.settings?.lastUpdatedAt && (
              <p className="text-xs text-neutral-500 dark:text-neutral-400 pb-3">
                Settings last updated {formatDateTime(status.settings.lastUpdatedAt)}
              </p>
            )}
          </>
        ) : (
          <div className="flex items-center gap-2 py-4 text-sm text-neutral-500 dark:text-neutral-400">
            <CheckCircle2 className="w-4 h-4" /> No status available
          </div>
        )}
      </div>
    </section>
  )
}
