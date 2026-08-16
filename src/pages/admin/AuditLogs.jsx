import { useState, useEffect, useCallback } from 'react'
import { Search, RefreshCw, X, FileText } from 'lucide-react'
import { adminApi } from '../../services/api'
import { formatDateTime, relativeTime } from '../../lib/format'
import { SkeletonTable } from '../../components/ui/Skeleton'
import EmptyState from '../../components/ui/EmptyState'
import Pagination from '../../components/ui/Pagination'
import { Th } from '../../components/ui/Table'
import { DEFAULT_PAGE_SIZE } from '../../lib/constants'

const ACTION_STYLES = {
  'user.suspend':      'bg-red-100 text-red-700',
  'user.restore':      'bg-emerald-100 text-emerald-700',
  'role.change':       'bg-sky-100 text-sky-700',
  'property.verify':   'bg-teal-100 text-teal-700',
  'property.unverify': 'bg-orange-100 text-orange-700',
  'property.delete':   'bg-red-100 text-red-700',
  'setting.update':    'bg-yellow-100 text-yellow-700',
}

export default function AuditLogs() {
  const [logs, setLogs] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [search, setSearch] = useState('')

  const fetchLogs = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminApi.getAuditLogs()
      let filtered = data || []
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        filtered = filtered.filter(l => 
          l.actor_email?.toLowerCase().includes(q) ||
          l.action?.toLowerCase().includes(q) ||
          l.target_label?.toLowerCase().includes(q)
        )
      }
      setLogs(filtered)
      setTotal(filtered.length)
    } catch (_) {}
    setLoading(false)
  }, [search, page, pageSize])

  useEffect(() => { fetchLogs() }, [fetchLogs])
  useEffect(() => { setPage(1) }, [search])

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-7xl 2xl:max-w-[1600px] mx-auto w-full">
      <div className="flex flex-wrap items-start gap-3 justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Audit Logs</h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">Immutable record of all admin actions</p>
        </div>
        <button onClick={fetchLogs} className="p-2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition min-w-[38px] min-h-[38px] flex items-center justify-center">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
        <input
          type="text"
          placeholder="Search actor, action, target…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-10 pr-9 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white"
        />
        {search && (
          <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-1">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 overflow-hidden transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/40">
              <tr>
                <Th label="When" />
                <Th label="Actor" />
                <Th label="Action" />
                <Th label="Target" />
                <Th label="Details" />
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-50 dark:divide-neutral-800/60">
              {loading ? (
                <SkeletonTable rows={10} />
              ) : logs.length === 0 ? (
                <tr><td colSpan={5}>
                  <EmptyState icon={FileText} title="No audit entries" description="Admin actions will appear here." />
                </td></tr>
              ) : logs.map(log => (
                <tr key={log.id} className="hover:bg-neutral-50/50 dark:hover:bg-neutral-800/40 transition-colors">
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">{relativeTime(log.created_at)}</div>
                    <div className="text-xs text-neutral-400 dark:text-neutral-500">{formatDateTime(log.created_at)}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="text-sm font-medium text-neutral-800 dark:text-neutral-200 whitespace-nowrap">{log.actor_email ?? '—'}</div>
                  </td>
                  <td className="py-3 px-4">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-lg whitespace-nowrap ${ACTION_STYLES[log.action] ?? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'}`}>
                      {log.action}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    {log.target_label ? (
                      <div>
                        <div className="text-sm text-neutral-700 dark:text-neutral-300">{log.target_label}</div>
                        <div className="text-xs text-neutral-400 dark:text-neutral-500 capitalize">{log.target_type}</div>
                      </div>
                    ) : <span className="text-neutral-300 dark:text-neutral-600 text-sm">—</span>}
                  </td>
                  <td className="py-3 px-4 max-w-[240px]">
                    {log.metadata ? (
                      <pre className="text-xs text-neutral-500 dark:text-neutral-400 font-mono bg-neutral-50 dark:bg-neutral-800 rounded-lg px-2 py-1 overflow-x-auto">
                        {JSON.stringify(log.metadata, null, 1)}
                      </pre>
                    ) : <span className="text-neutral-300 dark:text-neutral-600 text-sm">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-neutral-100 dark:border-neutral-800 px-4">
          <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} onPageSizeChange={s => { setPageSize(s); setPage(1) }} />
        </div>
      </div>
    </div>
  )
}
