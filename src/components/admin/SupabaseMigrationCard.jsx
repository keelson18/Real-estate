import { useState, useEffect } from 'react'
import { 
  Database, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  RefreshCw, 
  Copy, 
  Check, 
  ExternalLink, 
  UploadCloud, 
  ArrowRight,
  Server,
  Layers,
  FileCode
} from 'lucide-react'
import { adminApi } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'

const SCHEMA_SQL = `-- ====================================================================
-- XPROPERTY SUPABASE SCHEMA & DATABASE SETUP
-- ====================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.profiles (
  id text PRIMARY KEY,
  name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text DEFAULT '',
  role text NOT NULL DEFAULT 'buyer' CHECK (role IN ('buyer', 'owner', 'admin')),
  is_active boolean NOT NULL DEFAULT true,
  is_verified boolean NOT NULL DEFAULT false,
  email_verified boolean NOT NULL DEFAULT true,
  avatar_url text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public profiles read policy" ON public.profiles;
CREATE POLICY "Public profiles read policy" ON public.profiles FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public profiles insert policy" ON public.profiles;
CREATE POLICY "Public profiles insert policy" ON public.profiles FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Public profiles update policy" ON public.profiles;
CREATE POLICY "Public profiles update policy" ON public.profiles FOR UPDATE USING (true);

-- 2. PROPERTIES TABLE
CREATE TABLE IF NOT EXISTS public.properties (
  id text PRIMARY KEY,
  owner_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  price numeric NOT NULL CHECK (price >= 0),
  transaction_type text NOT NULL CHECK (transaction_type IN ('sale', 'rent')),
  property_type text NOT NULL CHECK (property_type IN ('house', 'land', 'shop', 'office', 'apartment')),
  city text NOT NULL,
  area text NOT NULL DEFAULT '',
  size numeric,
  rooms integer,
  images text[] DEFAULT '{}',
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'pending', 'sold', 'rented')),
  is_verified boolean NOT NULL DEFAULT false,
  views_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public properties read policy" ON public.properties;
CREATE POLICY "Public properties read policy" ON public.properties FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public properties insert policy" ON public.properties;
CREATE POLICY "Public properties insert policy" ON public.properties FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Public properties update policy" ON public.properties FOR UPDATE USING (true);
DROP POLICY IF EXISTS "Public properties delete policy" ON public.properties;
CREATE POLICY "Public properties delete policy" ON public.properties FOR DELETE USING (true);

-- 3. REVIEWS TABLE
CREATE TABLE IF NOT EXISTS public.reviews (
  id text PRIMARY KEY,
  seller_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reviewer_id text NOT NULL,
  property_id text REFERENCES public.properties(id) ON DELETE SET NULL,
  rating numeric NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment text NOT NULL DEFAULT '',
  is_verified_buyer boolean NOT NULL DEFAULT true,
  reviewer_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public reviews read policy" ON public.reviews;
CREATE POLICY "Public reviews read policy" ON public.reviews FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public reviews insert policy" ON public.reviews;
CREATE POLICY "Public reviews insert policy" ON public.reviews FOR INSERT WITH CHECK (true);

-- 4. VIEWING REQUESTS TABLE
CREATE TABLE IF NOT EXISTS public.viewing_requests (
  id text PRIMARY KEY,
  property_id text NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined', 'cancelled')),
  notes text DEFAULT '',
  requested_date text,
  time_slot text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.viewing_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public viewing requests read policy" ON public.viewing_requests;
CREATE POLICY "Public viewing requests read policy" ON public.viewing_requests FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public viewing requests insert policy" ON public.viewing_requests FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Public viewing requests update policy" ON public.viewing_requests FOR UPDATE USING (true);

-- 5. MESSAGES TABLE
CREATE TABLE IF NOT EXISTS public.messages (
  id text PRIMARY KEY,
  sender_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  property_id text REFERENCES public.properties(id) ON DELETE SET NULL,
  content text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public messages read policy" ON public.messages;
CREATE POLICY "Public messages read policy" ON public.messages FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public messages insert policy" ON public.messages FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Public messages update policy" ON public.messages FOR UPDATE USING (true);

-- 6. FAVORITES TABLE
CREATE TABLE IF NOT EXISTS public.favorites (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  property_id text NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public favorites read policy" ON public.favorites;
CREATE POLICY "Public favorites read policy" ON public.favorites FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public favorites insert policy" ON public.favorites FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Public favorites delete policy" ON public.favorites FOR DELETE USING (true);

-- 7. PLATFORM SETTINGS TABLE
CREATE TABLE IF NOT EXISTS public.platform_settings (
  key text PRIMARY KEY,
  value text NOT NULL DEFAULT '',
  description text DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public settings read policy" ON public.platform_settings;
CREATE POLICY "Public settings read policy" ON public.platform_settings FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public settings update policy" ON public.platform_settings FOR UPDATE USING (true);
DROP POLICY IF EXISTS "Public settings insert policy" ON public.platform_settings FOR INSERT WITH CHECK (true);

-- 8. NOTIFICATION LOGS TABLE
CREATE TABLE IF NOT EXISTS public.notification_logs (
  id text PRIMARY KEY,
  owner_id text,
  renter_id text,
  property_id text,
  trigger_type text NOT NULL,
  channel text NOT NULL DEFAULT 'in-app',
  message text NOT NULL,
  status text NOT NULL DEFAULT 'sent',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public notifications read policy" ON public.notification_logs;
CREATE POLICY "Public notifications read policy" ON public.notification_logs FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public notifications insert policy" ON public.notification_logs FOR INSERT WITH CHECK (true);

-- 9. AUDIT LOGS TABLE
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id text PRIMARY KEY,
  actor_id text,
  actor_email text,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text,
  target_label text,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public audit logs read policy" ON public.audit_logs;
CREATE POLICY "Public audit logs read policy" ON public.audit_logs FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public audit logs insert policy" ON public.audit_logs FOR INSERT WITH CHECK (true);`

export default function SupabaseMigrationCard() {
  const { success, error: toastError, info } = useToast()
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [migrating, setMigrating] = useState(false)
  const [copied, setCopied] = useState(false)
  const [migrationResult, setMigrationResult] = useState(null)

  const fetchStatus = async () => {
    setLoading(true)
    try {
      const res = await adminApi.getSupabaseStatus()
      setStatus(res)
    } catch (err) {
      console.warn('Could not retrieve Supabase status:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchStatus()
  }, [])

  const handleCopySchema = async () => {
    try {
      await navigator.clipboard.writeText(SCHEMA_SQL)
      setCopied(true)
      success('Complete Supabase SQL schema copied to clipboard!')
      setTimeout(() => setCopied(false), 3000)
    } catch (err) {
      toastError('Failed to copy to clipboard')
    }
  }

  const handleRunMigration = async () => {
    setMigrating(true)
    setMigrationResult(null)
    try {
      const res = await adminApi.migrateSupabase()
      setMigrationResult(res)
      if (res.success) {
        success(`Successfully migrated ${res.totalSucceeded} records into Supabase!`)
      } else {
        toastError('Migration finished with warnings. Please ensure all tables exist in Supabase.')
      }
      await fetchStatus()
    } catch (err) {
      toastError(err.message || 'Migration encountered an error')
    } finally {
      setMigrating(false)
    }
  }

  const projectId = status?.url ? status.url.replace('https://', '').split('.')[0] : ''
  const sqlEditorLink = projectId ? `https://supabase.com/dashboard/project/${projectId}/sql/new` : 'https://supabase.com/dashboard'

  return (
    <div className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200/80 dark:border-neutral-800 p-6 sm:p-8 shadow-xs space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-neutral-100 dark:border-neutral-800">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-200 dark:border-emerald-800/60 shrink-0">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-neutral-900 dark:text-white">
                Supabase Database Connection & Migration
              </h2>
              {status?.connected && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Connected
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
              Target instance: <code className="text-xs font-mono font-bold text-neutral-700 dark:text-neutral-300">{status?.url || (import.meta.env.VITE_SUPABASE_URL || 'Configured via .env')}</code>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchStatus}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 transition self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Test & Refresh</span>
        </button>
      </div>

      {/* Latency & Key stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-neutral-50 dark:bg-neutral-800/60 p-4 rounded-2xl border border-neutral-200/60 dark:border-neutral-800">
          <div className="text-xs text-neutral-400 font-medium mb-1">Instance Status</div>
          <div className="flex items-center gap-2 text-sm font-bold text-neutral-900 dark:text-white">
            {status?.connected ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span>Online & Reachable</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-4 h-4 text-amber-500" />
                <span>Checking connectivity</span>
              </>
            )}
          </div>
        </div>

        <div className="bg-neutral-50 dark:bg-neutral-800/60 p-4 rounded-2xl border border-neutral-200/60 dark:border-neutral-800">
          <div className="text-xs text-neutral-400 font-medium mb-1">Ping Latency</div>
          <div className="text-sm font-bold text-neutral-900 dark:text-white">
            {status?.latencyMs ? `${status.latencyMs} ms` : '—'}
          </div>
        </div>

        <div className="bg-neutral-50 dark:bg-neutral-800/60 p-4 rounded-2xl border border-neutral-200/60 dark:border-neutral-800">
          <div className="text-xs text-neutral-400 font-medium mb-1">Publishable Key</div>
          <div className="text-xs font-mono font-semibold text-neutral-700 dark:text-neutral-300 truncate">
            {status?.keyPreview || 'Loaded from .env'}
          </div>
        </div>
      </div>

      {/* Two-Step Setup Workflow */}
      <div className="bg-blue-50/70 dark:bg-blue-950/40 rounded-2xl p-5 border border-blue-200 dark:border-blue-900/60 space-y-4">
        <div className="flex items-center gap-2 text-blue-900 dark:text-blue-200 font-bold text-sm">
          <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <span>Quick 2-Step Migration Guide</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          
          {/* Step 1 */}
          <div className="bg-white dark:bg-neutral-900 p-4 rounded-xl border border-blue-100 dark:border-blue-900/40 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                Step 1: Execute Schema in Supabase
              </span>
              <span className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-xs font-extrabold flex items-center justify-center">
                1
              </span>
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              Copy the complete database schema SQL and paste it into your Supabase project's SQL Editor to create tables and security policies.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopySchema}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition shadow-xs"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied to Clipboard!' : 'Copy Schema SQL'}</span>
              </button>

              <a
                href={sqlEditorLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 transition"
              >
                <span>Open SQL Editor</span>
                <ExternalLink className="w-3 h-3 text-neutral-400" />
              </a>
            </div>
          </div>

          {/* Step 2 */}
          <div className="bg-white dark:bg-neutral-900 p-4 rounded-xl border border-blue-100 dark:border-blue-900/40 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                Step 2: Transfer & Seed Data
              </span>
              <span className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-xs font-extrabold flex items-center justify-center">
                2
              </span>
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              Once tables are created, click below to migrate all properties, user accounts, reviews, settings, and logs directly into Supabase.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={handleRunMigration}
                disabled={migrating}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white transition shadow-xs"
              >
                {migrating ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Migrating Data into Supabase...</span>
                  </>
                ) : (
                  <>
                    <UploadCloud className="w-4 h-4" />
                    <span>Migrate Data to Supabase Now</span>
                  </>
                )}
              </button>
            </div>
          </div>

        </div>
      </div>

      {/* Table Status Audit */}
      {status?.tables && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Supabase Tables Status
            </h3>
            <span className="text-xs text-neutral-400">
              {Object.values(status.tables).filter(t => t.exists).length} of {Object.keys(status.tables).length} tables detected
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {Object.entries(status.tables).map(([tableName, info]) => (
              <div 
                key={tableName} 
                className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
                  info.exists 
                    ? 'bg-emerald-50/50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/40 text-emerald-900 dark:text-emerald-200' 
                    : 'bg-neutral-50 dark:bg-neutral-800/40 border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400'
                }`}
              >
                <div className="flex items-center gap-2 font-mono font-medium">
                  {info.exists ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                  )}
                  <span>{tableName}</span>
                </div>
                <span className="font-semibold">
                  {info.exists ? `${info.rowCount} rows` : 'Pending'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Migration Report if executed */}
      {migrationResult && (
        <div className="p-4 rounded-2xl bg-neutral-900 text-white dark:bg-black border border-neutral-800 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-sm text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Migration Execution Summary
            </span>
            <span className="text-neutral-400">{new Date(migrationResult.timestamp).toLocaleTimeString()}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-neutral-300">
            {Object.entries(migrationResult.report || {}).map(([tbl, res]) => (
              <div key={tbl} className="bg-neutral-800/60 p-2 rounded-lg flex justify-between items-center">
                <span className="font-mono">{tbl}:</span>
                <span className={res.succeeded > 0 ? 'text-emerald-400 font-bold' : 'text-amber-400'}>
                  {res.succeeded}/{res.attempted}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  )
}
