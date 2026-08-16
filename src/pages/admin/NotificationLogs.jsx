import { useState, useEffect, useCallback } from 'react'
import { Search, SlidersHorizontal, RefreshCw, X, Bell, CheckCircle, XCircle, Clock, MessageCircle, Eye } from 'lucide-react'
import { adminApi } from '../../services/api'
import { formatDateTime } from '../../lib/format'
import { StatusBadge, ChannelBadge } from '../../components/ui/Badge'
import { SkeletonTable } from '../../components/ui/Skeleton'
import StatCard from '../../components/ui/StatCard'
import EmptyState from '../../components/ui/EmptyState'
import Pagination from '../../components/ui/Pagination'
import { Th } from '../../components/ui/Table'
import { DEFAULT_PAGE_SIZE } from '../../lib/constants'

export default function NotificationLogs() {
  const [logs, setLogs] = useState([])
  const [total, setTotal] = useState(0)
  const [counts, setCounts] = useState({ sent: 0, failed: 0, pending: 0, sms: 0, whatsapp: 0 })
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [sortDir] = useState('desc')
  const [filters, setFilters] = useState({ search: '', status: '', channel: '', trigger: '' })
  const [showFilters, setShowFilters] = useState(false)

  const fetchLogs = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminApi.getNotificationLogs()
      let rows = data || []
      
      if (filters.status) rows = rows.filter(r => r.status === filters.status)
      if (filters.channel) rows = rows.filter(r => r.channel === filters.channel)
      if (filters.trigger) rows = rows.filter(r => r.trigger_type === filters.trigger)

      if (filters.search.trim()) {
        const q = filters.search.toLowerCase()
        rows = rows.filter(l =>
          l.owner?.name?.toLowerCase().includes(q) ||
          l.renter?.name?.toLowerCase().includes(q) ||
          l.property?.title?.toLowerCase().includes(q) ||
          l.message?.toLowerCase().includes(q)
        )
      }

      const all = data || []
      setCounts({
        sent:     all.filter(r => r.status === 'sent').length,
        failed:   all.filter(r => r.status === 'failed').length,
        pending:  all.filter(r => r.status === 'pending').length,
        sms:      all.filter(r => r.channel === 'sms').length,
        whatsapp: all.filter(r => r.channel === 'whatsapp').length,
      })

      setLogs(rows)
      setTotal(rows.length)
    } catch (_) {}
    setLoading(false)
  }, [filters, sortDir, page, pageSize])

  useEffect(() => { fetchLogs() }, [fetchLogs])
  useEffect(() => { setPage(1) }, [filters, sortDir])

  const updateFilter = (key, value) => setFilters(f => ({ ...f, [key]: value }))
  const clearFilters = () => setFilters({ search: '', status: '', channel: '', trigger: '' })
  const hasActiveFilters = !!(filters.status || filters.channel || filters.trigger)

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-7xl 2xl:max-w-[1600px] mx-auto w-full">
      <div className="flex flex-wrap items-start gap-3 justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Notification Logs</h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">SMS & WhatsApp dispatch history</p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetchLogs} className="p-2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition min-w-[38px] min-h-[38px] flex items-center justify-center">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setShowFilters(f => !f)}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-medium transition min-h-[38px] ${showFilters ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-900/60 text-blue-700 dark:text-blue-300' : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'}`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
            {hasActiveFilters && <span className="w-2 h-2 rounded-full bg-blue-600" />}
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <StatCard label="Sent"     value={counts.sent}     icon={CheckCircle} iconBg="bg-emerald-50 dark:bg-emerald-950/60" iconColor="text-emerald-600 dark:text-emerald-400" loading={loading} />
        <StatCard label="Failed"   value={counts.failed}   icon={XCircle}     iconBg="bg-red-50 dark:bg-red-950/60"     iconColor="text-red-600 dark:text-red-400"     loading={loading} />
        <StatCard label="Pending"  value={counts.pending}  icon={Clock}       iconBg="bg-yellow-50 dark:bg-yellow-950/60"  iconColor="text-yellow-600 dark:text-yellow-400"  loading={loading} />
        <StatCard label="SMS"      value={counts.sms}      icon={Bell}        iconBg="bg-blue-50 dark:bg-blue-950/60"    iconColor="text-blue-600 dark:text-blue-400"    loading={loading} />
        <StatCard label="WhatsApp" value={counts.whatsapp} icon={MessageCircle} iconBg="bg-green-50 dark:bg-green-950/60" iconColor="text-green-600 dark:text-green-400"   loading={loading} />
      </div>

      {/* Search + Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input
            type="text"
            placeholder="Search owner, renter, property, message…"
            value={filters.search}
            onChange={e => updateFilter('search', e.target.value)}
            className="w-full pl-10 pr-9 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white"
          />
          {filters.search && (
            <button onClick={() => updateFilter('search', '')} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-1">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        {showFilters && (
          <div className="flex flex-wrap gap-3 p-4 bg-neutral-50 dark:bg-neutral-900/70 rounded-xl border border-neutral-100 dark:border-neutral-800">
            {[
              { label: 'Status',  key: 'status',  opts: [['sent','Sent'],['failed','Failed'],['pending','Pending']] },
              { label: 'Channel', key: 'channel', opts: [['sms','SMS'],['whatsapp','WhatsApp']] },
              { label: 'Trigger', key: 'trigger', opts: [['view_request','View Request'],['message','Message']] },
            ].map(({ label, key, opts }) => (
              <div key={key} className="flex flex-col gap-1 min-w-36">
                <label className="text-xs font-medium text-neutral-500 dark:text-neutral-400">{label}</label>
                <select value={filters[key]} onChange={e => updateFilter(key, e.target.value)}
                  className="px-3 py-2 border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white">
                  <option value="">All</option>
                  {opts.map(([v,l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
            ))}
            {hasActiveFilters && (
              <div className="flex items-end">
                <button onClick={clearFilters} className="flex items-center gap-1.5 text-sm text-red-600 dark:text-red-400 hover:text-red-700 px-2 py-2">
                  <X className="w-3.5 h-3.5" />Clear
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 overflow-hidden transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/40">
              <tr>
                <Th label="Owner" />
                <Th label="Renter" />
                <Th label="Property" />
                <Th label="Trigger" />
                <Th label="Channel" />
                <Th label="Message" />
                <Th label="Status" />
                <Th label="Time" />
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-50 dark:divide-neutral-800/60">
              {loading ? (
                <SkeletonTable rows={10} />
              ) : logs.length === 0 ? (
                <tr><td colSpan={8}>
                  <EmptyState icon={Bell} title="No notifications found" description="Try adjusting your filters." />
                </td></tr>
              ) : logs.map(log => (
                <tr key={log.id} className="hover:bg-neutral-50/50 dark:hover:bg-neutral-800/40 transition-colors">
                  <td className="py-3 px-4 text-sm font-medium text-neutral-800 dark:text-neutral-200 whitespace-nowrap">
                    {log.owner?.name ?? <span className="text-neutral-300 dark:text-neutral-600">—</span>}
                  </td>
                  <td className="py-3 px-4 text-sm text-neutral-600 dark:text-neutral-300 whitespace-nowrap">
                    {log.renter?.name ?? <span className="text-neutral-300 dark:text-neutral-600">—</span>}
                  </td>
                  <td className="py-3 px-4 max-w-[140px]">
                    <span className="text-sm text-neutral-600 dark:text-neutral-300 line-clamp-1">
                      {log.property?.title ?? <span className="text-neutral-300 dark:text-neutral-600">—</span>}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-lg flex items-center gap-1 w-fit whitespace-nowrap ${
                      log.trigger_type === 'view_request' ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300' : 'bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300'
                    }`}>
                      {log.trigger_type === 'view_request' ? <Eye className="w-3 h-3" /> : <MessageCircle className="w-3 h-3" />}
                      {log.trigger_type === 'view_request' ? 'View Req' : 'Message'}
                    </span>
                  </td>
                  <td className="py-3 px-4"><ChannelBadge channel={log.channel} /></td>
                  <td className="py-3 px-4 max-w-[220px]">
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-2 leading-relaxed">{log.message}</p>
                  </td>
                  <td className="py-3 px-4"><StatusBadge status={log.status} /></td>
                  <td className="py-3 px-4 text-xs text-neutral-400 dark:text-neutral-500 whitespace-nowrap">{formatDateTime(log.created_at)}</td>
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
