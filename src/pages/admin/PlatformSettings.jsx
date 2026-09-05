import { useState, useEffect } from 'react'
import { Save, Settings, AlertCircle } from 'lucide-react'
import { adminApi } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import { useAuth } from '../../contexts/AuthContext'
import { writeAuditLog } from '../../lib/audit'
import { AUDIT_ACTIONS } from '../../lib/constants'
import { formatDateTime } from '../../lib/format'
import { SkeletonCard } from '../../components/ui/Skeleton'
import SupabaseMigrationCard from '../../components/admin/SupabaseMigrationCard'

export default function PlatformSettings() {
  const { profile: adminProfile } = useAuth()
  const { success, error: toastError } = useToast()
  const [settings, setSettings] = useState([])
  const [draft, setDraft] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(null)

  useEffect(() => { fetchSettings() }, [])

  const fetchSettings = async () => {
    setLoading(true)
    try {
      const data = await adminApi.getSettings()
      const rows = data || []
      setSettings(rows)
      setDraft(Object.fromEntries(rows.map(s => [s.key, s.value])))
    } catch (err) {
      toastError(err.message)
    }
    setLoading(false)
  }

  const saveSetting = async (key) => {
    setSaving(key)
    try {
      await adminApi.updateSetting(key, draft[key])
      success(`Setting "${key}" saved`)
      setSettings(prev => prev.map(s => s.key === key ? { ...s, value: draft[key], updated_at: new Date().toISOString() } : s))
    } catch (err) {
      toastError(err.message)
    }
    setSaving(null)
  }

  const isDirty = (key) => {
    const orig = settings.find(s => s.key === key)
    return orig ? draft[key] !== orig.value : false
  }

  const renderInput = (s) => {
    const val = draft[s.key] ?? ''
    const onChange = (v) => setDraft(d => ({ ...d, [s.key]: v }))

    if (s.key === 'maintenance_mode' || s.key === 'allow_new_registrations') {
      return (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onChange(val === 'true' ? 'false' : 'true')}
            className={`relative w-11 h-6 rounded-full transition-colors ${val === 'true' ? 'bg-blue-600' : 'bg-neutral-200 dark:bg-neutral-700'}`}
          >
            <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${val === 'true' ? 'translate-x-5' : 'translate-x-0'}`} />
          </button>
          <span className="text-sm text-neutral-600 dark:text-neutral-300">{val === 'true' ? 'Enabled' : 'Disabled'}</span>
        </div>
      )
    }
    return (
      <input
        type="text"
        value={val}
        onChange={e => onChange(e.target.value)}
        className="w-full px-4 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white"
      />
    )
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-5xl 2xl:max-w-[1600px] mx-auto w-full">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Platform & Database Settings</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">Manage live Supabase database sync, cloud migration, and global platform flags</p>
      </div>

      {/* Supabase Database Connection & Migration Tool */}
      <SupabaseMigrationCard />

      <div className="pt-2">
        <h2 className="text-lg font-bold text-neutral-900 dark:text-white mb-1">General Settings</h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-4">Runtime platform behavior flags</p>
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : (
        <div className="space-y-3">
          {settings.map(s => (
            <div key={s.key} className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-5 transition-colors">
              <div className="flex items-start justify-between gap-4 mb-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <Settings className="w-4 h-4 text-neutral-400 shrink-0" />
                    <span className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 font-mono">{s.key}</span>
                    {isDirty(s.key) && (
                      <span className="flex items-center gap-1 text-xs text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-950/60 border border-yellow-200 dark:border-yellow-900/60 px-2 py-0.5 rounded-lg">
                        <AlertCircle className="w-3 h-3" />
                        Unsaved
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-1 ml-6">{s.description}</p>
                </div>
                <button
                  onClick={() => saveSetting(s.key)}
                  disabled={!isDirty(s.key) || saving === s.key}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-lg text-xs font-semibold transition shrink-0 min-h-[36px]"
                >
                  {saving === s.key
                    ? <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    : <Save className="w-3.5 h-3.5" />
                  }
                  Save
                </button>
              </div>
              {renderInput(s)}
              {s.updated_at && (
                <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-2">
                  Last updated {formatDateTime(s.updated_at)}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
