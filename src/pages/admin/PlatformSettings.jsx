import { useCallback, useEffect, useMemo, useState } from 'react'
import { Save, Info, AlertCircle, RefreshCw } from 'lucide-react'
import { adminApi } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import { formatDateTime } from '../../lib/format'
import { SkeletonCard } from '../../components/ui/Skeleton'
import SystemStatusCard from '../../components/admin/SystemStatusCard'
import DatabaseSyncCard from '../../components/admin/DatabaseSyncCard'

const CATEGORY_ORDER = ['listings', 'notifications', 'contacts', 'billing', 'unrecognised']

const CATEGORY_TITLES = {
  listings: 'Listings',
  notifications: 'Notifications',
  contacts: 'Buyer contacts',
  billing: 'Billing reference',
  unrecognised: 'Unrecognised settings',
}

const CATEGORY_HINTS = {
  listings: 'Applied by the server when listings are saved or created.',
  notifications: 'Controls which notification records the server writes.',
  contacts: 'Preferences for buyer contact sharing.',
  billing: 'Reference values only — no payment processing is performed.',
  unrecognised: 'Stored values that have no server-side behaviour attached.',
}

function isOn(value) {
  return value === true || value === 'true'
}

function normalise(value) {
  if (value === undefined || value === null) return ''
  return String(value)
}

function validateValue(setting, rawValue) {
  if (setting.type === 'number') {
    if (rawValue === '' || rawValue === null || rawValue === undefined) return 'Enter a number.'
    const parsed = Number(rawValue)
    if (!Number.isFinite(parsed)) return 'Enter a valid number.'
    if (setting.min !== undefined && parsed < setting.min) return `Value must be at least ${setting.min}.`
    if (setting.max !== undefined && parsed > setting.max) return `Value must be at most ${setting.max}.`
    return null
  }
  if (setting.type === 'select') {
    const options = (setting.options || []).map(o => o.value)
    if (!options.includes(rawValue)) return 'Choose one of the available options.'
  }
  return null
}

function SettingControl({ setting, value, onChange, invalid }) {
  const baseInput = `w-full px-4 py-2.5 border rounded-xl text-sm focus:outline-none focus:ring-2 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white transition ${
    invalid
      ? 'border-red-300 dark:border-red-800 focus:ring-red-500'
      : 'border-neutral-200 dark:border-neutral-700 focus:ring-blue-500'
  }`

  if (setting.type === 'boolean') {
    const on = isOn(value)
    return (
      <div className="flex items-center gap-3">
        <button
          type="button"
          role="switch"
          aria-checked={on}
          onClick={() => onChange(!on)}
          className={`relative w-11 h-6 rounded-full transition-colors ${on ? 'bg-blue-600' : 'bg-neutral-200 dark:bg-neutral-700'}`}
        >
          <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${on ? 'translate-x-5' : 'translate-x-0'}`} />
        </button>
        <span className="text-sm text-neutral-600 dark:text-neutral-300">{on ? 'Enabled' : 'Disabled'}</span>
      </div>
    )
  }

  if (setting.type === 'select') {
    return (
      <select value={normalise(value)} onChange={e => onChange(e.target.value)} className={baseInput}>
        {(setting.options || []).map(option => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    )
  }

  if (setting.type === 'number') {
    return (
      <div className="relative">
        {setting.unit && (
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-neutral-400">{setting.unit}</span>
        )}
        <input
          type="number"
          value={normalise(value)}
          min={setting.min}
          max={setting.max}
          onChange={e => onChange(e.target.value)}
          className={`${baseInput} ${setting.unit ? 'pl-8' : ''}`}
        />
      </div>
    )
  }

  return <span className="text-sm text-neutral-600 dark:text-neutral-300 break-all">{normalise(value) || '—'}</span>
}

export default function PlatformSettings() {
  const { success, error: toastError } = useToast()
  const [settings, setSettings] = useState([])
  const [draft, setDraft] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(null)

  const fetchSettings = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminApi.getSettings()
      const rows = Array.isArray(data) ? data : []
      setSettings(rows)
      setDraft(Object.fromEntries(rows.map(s => [s.key, s.value])))
    } catch (err) {
      toastError(err.message || 'Unable to load settings')
    } finally {
      setLoading(false)
    }
  }, [toastError])

  useEffect(() => { fetchSettings() }, [fetchSettings])

  const isDirty = (setting) => normalise(draft[setting.key]) !== normalise(setting.value)

  const grouped = useMemo(() => {
    const groups = new Map()
    settings.forEach(setting => {
      const category = setting.category || 'unrecognised'
      if (!groups.has(category)) groups.set(category, [])
      groups.get(category).push(setting)
    })
    return CATEGORY_ORDER
      .filter(category => groups.has(category))
      .map(category => ({ category, items: groups.get(category) }))
  }, [settings])

  const saveSetting = async (setting) => {
    const validationError = validateValue(setting, draft[setting.key])
    if (validationError) {
      toastError(validationError)
      return
    }

    setSaving(setting.key)
    try {
      const raw = setting.type === 'number' ? Number(draft[setting.key]) : draft[setting.key]
      await adminApi.updateSetting(setting.key, raw)
      success(`"${setting.label}" saved`)
      await fetchSettings()
    } catch (err) {
      toastError(err.message)
    } finally {
      setSaving(null)
    }
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-5xl 2xl:max-w-[1600px] mx-auto w-full">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Platform Settings</h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
            Server configuration and behaviour flags, validated by the API before they are stored
          </p>
        </div>
        <button
          type="button"
          onClick={fetchSettings}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-50 transition min-h-[36px]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Reload settings
        </button>
      </div>

      <SystemStatusCard />

      <DatabaseSyncCard />

      {loading && settings.length === 0 ? (
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : settings.length === 0 ? (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-8 text-center">
          <AlertCircle className="w-6 h-6 text-neutral-400 mx-auto mb-2" />
          <p className="text-sm text-neutral-500 dark:text-neutral-400">No platform settings were returned by the server.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(({ category, items }) => (
            <section key={category} className="space-y-3">
              <div>
                <h2 className="text-lg font-bold text-neutral-900 dark:text-white">
                  {CATEGORY_TITLES[category] || category}
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {CATEGORY_HINTS[category] || ''}
                </p>
              </div>

              {items.map(setting => {
                const dirty = isDirty(setting)
                const readOnly = !setting.known || setting.type === 'unknown'
                const validationError = readOnly ? null : validateValue(setting, draft[setting.key])
                const changed = dirty && !validationError

                return (
                  <div
                    key={setting.key}
                    className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-5 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-4 mb-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                            {setting.label}
                          </span>
                          <code className="text-[11px] px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 font-mono">
                            {setting.key}
                          </code>
                          {!readOnly && changed && (
                            <span className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-900/60 px-2 py-0.5 rounded-lg">
                              <AlertCircle className="w-3 h-3" />
                              Unsaved
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">{setting.description}</p>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 flex items-start gap-1">
                          <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                          <span>{setting.effect}</span>
                        </p>
                      </div>
                      {!readOnly && (
                        <button
                          onClick={() => saveSetting(setting)}
                          disabled={!changed || saving === setting.key || Boolean(validationError)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-lg text-xs font-semibold transition shrink-0 min-h-[36px]"
                        >
                          {saving === setting.key
                            ? <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            : <Save className="w-3.5 h-3.5" />}
                          Save
                        </button>
                      )}
                    </div>

                    <SettingControl
                      setting={setting}
                      value={draft[setting.key]}
                      invalid={Boolean(validationError)}
                      onChange={(value) => setDraft(current => ({ ...current, [setting.key]: value }))}
                    />

                    {validationError && (
                      <p className="text-xs text-red-600 dark:text-red-400 mt-2">{validationError}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                      {setting.min !== undefined || setting.max !== undefined ? (
                        <span>Allowed range: {setting.min ?? 0}–{setting.max ?? '∞'}{setting.unit ? ` ${setting.unit}` : ''}</span>
                      ) : null}
                      {setting.default_value !== undefined && (
                        <span>Default: {normalise(setting.default_value) || '—'}</span>
                      )}
                      <span>
                        {setting.updated_at
                          ? `Last updated ${formatDateTime(setting.updated_at)}`
                          : 'Using the built-in default'}
                      </span>
                    </div>
                  </div>
                )
              })}
            </section>
          ))}
        </div>
      )}
    </div>
  )
}