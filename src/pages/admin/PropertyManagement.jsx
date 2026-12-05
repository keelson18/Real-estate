import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  Search, SlidersHorizontal, RefreshCw, X, Building2,
  BadgeCheck, Eye, Trash2, CheckSquare, Square,
} from 'lucide-react'
import { getImageUrl } from '../../lib/supabase'
import { propertiesApi, adminApi } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import { useAuth } from '../../contexts/AuthContext'
import { DEFAULT_PAGE_SIZE, PROPERTY_TYPES, TRANSACTION_TYPES, PROPERTY_STATUSES, PROPERTY_TYPE_LABELS } from '../../lib/constants'
import { formatDate, formatCurrency, rentalPeriodLabel } from '../../lib/format'
import { Th } from '../../components/ui/Table'
import { StatusBadge, TransactionBadge } from '../../components/ui/Badge'
import { SkeletonTable } from '../../components/ui/Skeleton'
import EmptyState from '../../components/ui/EmptyState'
import Pagination from '../../components/ui/Pagination'
import ConfirmModal from '../../components/ConfirmModal'

export default function PropertyManagement() {
  const { profile: adminProfile } = useAuth()
  const { success, error: toastError } = useToast()
  const [properties, setProperties] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [sortKey, setSortKey] = useState('created_at')
  const [sortDir, setSortDir] = useState('desc')
  const [filters, setFilters] = useState({ search: '', status: '', type: '', transaction: '', verified: '' })
  const [showFilters, setShowFilters] = useState(false)
  const [deleteId, setDeleteId] = useState(null)

  const fetchProperties = useCallback(async () => {
    setLoading(true)
    try {
      const data = await propertiesApi.list({
        q: filters.search.trim() || undefined,
        status: filters.status || undefined,
        type: filters.type || undefined,
        transaction: filters.transaction || undefined,
      })
      
      let filtered = data || []
      if (filters.verified === 'yes') filtered = filtered.filter(p => p.is_verified)
      if (filters.verified === 'no') filtered = filtered.filter(p => !p.is_verified)

      setProperties(filtered)
      setTotal(filtered.length)
    } catch (err) {
      toastError(err.message)
    }
    setLoading(false)
  }, [filters, sortKey, sortDir, page, pageSize])

  useEffect(() => { fetchProperties() }, [fetchProperties])
  useEffect(() => { setPage(1) }, [filters, sortKey, sortDir])

  const handleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
  }

  const toggleVerify = async (p) => {
    const next = !p.is_verified
    try {
      await adminApi.verifyProperty(p.id, next)
      success(next ? `"${p.title}" verified` : `"${p.title}" unverified`)
      setProperties(prev => prev.map(x => x.id === p.id ? { ...x, is_verified: next } : x))
    } catch (err) {
      toastError(err.message)
    }
  }

  const confirmDelete = async () => {
    if (!deleteId) return
    const prop = properties.find(p => p.id === deleteId)
    try {
      await propertiesApi.delete(deleteId)
      success('Property deleted')
      setProperties(prev => prev.filter(x => x.id !== deleteId))
      setTotal(t => t - 1)
    } catch (err) {
      toastError(err.message)
    }
    setDeleteId(null)
  }

  const updateFilter = (key, value) => setFilters(f => ({ ...f, [key]: value }))
  const clearFilters = () => setFilters({ search: '', status: '', type: '', transaction: '', verified: '' })
  const hasActiveFilters = !!(filters.status || filters.type || filters.transaction || filters.verified)

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-7xl 2xl:max-w-[1600px] mx-auto w-full">
      <div className="flex flex-wrap items-start gap-3 justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Property Management</h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
            {loading ? 'Loading…' : `${(Number(total) || 0).toLocaleString()} propert${total !== 1 ? 'ies' : 'y'}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={fetchProperties} className="p-2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition min-w-[38px] min-h-[38px] flex items-center justify-center" title="Refresh">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setShowFilters(f => !f)}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-medium transition min-h-[38px] ${
              showFilters ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-900/60 text-blue-700 dark:text-blue-300' : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
            {hasActiveFilters && <span className="w-2 h-2 rounded-full bg-blue-600" />}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input
            type="text"
            placeholder="Search title, city, area…"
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
              { label: 'Status',      key: 'status',      opts: PROPERTY_STATUSES.map(s => [s, s]) },
              { label: 'Type',        key: 'type',        opts: PROPERTY_TYPES.map(t => [t, t]) },
              { label: 'Transaction', key: 'transaction', opts: TRANSACTION_TYPES.map(t => [t, t === 'sale' ? 'For Sale' : 'For Rent']) },
              { label: 'Verified',    key: 'verified',    opts: [['yes','Verified'],['no','Unverified']] },
            ].map(({ label, key, opts }) => (
              <div key={key} className="flex flex-col gap-1 min-w-36">
                <label className="text-xs font-medium text-neutral-500 dark:text-neutral-400">{label}</label>
                <select
                  value={filters[key]}
                  onChange={e => updateFilter(key, e.target.value)}
                  className="px-3 py-2 border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white capitalize"
                >
                  <option value="">All</option>
                  {opts.map(([v, l]) => <option key={v} value={v} className="capitalize">{l}</option>)}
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
                <th className="pl-5 py-3 w-16"><span className="sr-only">Image</span></th>
                <Th label="Title"   sortKey="title"         activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <Th label="Owner" />
                <Th label="Price"   sortKey="price"         activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <Th label="Type"    sortKey="property_type" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <Th label="Status"  sortKey="status"        activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <Th label="Listed"  sortKey="created_at"    activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <Th label="Verified" />
                <Th label="Actions" srOnly />
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-50 dark:divide-neutral-800/60">
              {loading ? (
                <SkeletonTable rows={10} />
              ) : properties.length === 0 ? (
                <tr><td colSpan={9}>
                  <EmptyState icon={Building2} title="No properties found" description="Try adjusting your search or filters." />
                </td></tr>
              ) : properties.map(p => (
                <tr key={p.id} className="hover:bg-neutral-50/60 dark:hover:bg-neutral-800/40 transition-colors group">
                  <td className="pl-5 py-3">
                    <img
                      src={getImageUrl(p.images?.[0] ?? 'https://images.pexels.com/photos/106399/pexels-photo-106399.jpeg?auto=compress&cs=tinysrgb&w=200')}
                      alt=""
                      className="w-12 h-9 rounded-lg object-cover"
                    />
                  </td>
                  <td className="py-3 px-4 max-w-[180px]">
                    <div className="text-sm font-semibold text-neutral-900 dark:text-white truncate">{p.title}</div>
                    <div className="text-xs text-neutral-400 dark:text-neutral-500 truncate">{p.area}, {p.city}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="text-sm text-neutral-600 dark:text-neutral-300 whitespace-nowrap">{p.profiles?.name ?? '—'}</div>
                    <div className="text-xs text-neutral-400 dark:text-neutral-500 truncate max-w-[140px]">{p.profiles?.email ?? ''}</div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="text-sm font-semibold text-neutral-900 dark:text-white">{formatCurrency(p.price, { currency: p.currency })}</span>
                    {p.transaction_type !== 'sale' && p.rental_frequency && <span className="text-xs text-neutral-400 dark:text-neutral-500">/{rentalPeriodLabel(p.rental_frequency)}</span>}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-neutral-600 dark:text-neutral-400">{PROPERTY_TYPE_LABELS[p.property_type] || p.property_type}</span>
                      <TransactionBadge type={p.transaction_type} />
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="py-3 px-4">
                    <span className="text-xs text-neutral-500 dark:text-neutral-400 whitespace-nowrap">{formatDate(p.created_at)}</span>
                  </td>
                  <td className="py-3 px-4">
                    {p.is_verified
                      ? <span className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium"><BadgeCheck className="w-3.5 h-3.5" />Yes</span>
                      : <span className="text-xs text-neutral-400 dark:text-neutral-500">No</span>
                    }
                  </td>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <Link
                        to={`/property/${p.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="View listing"
                        className="p-1.5 text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-neutral-800 rounded-lg transition min-w-[32px] min-h-[32px] flex items-center justify-center"
                      >
                        <Eye className="w-4 h-4" />
                      </Link>
                      <button
                        onClick={() => toggleVerify(p)}
                        title={p.is_verified ? 'Remove verification' : 'Verify listing'}
                        className={`p-1.5 rounded-lg transition min-w-[32px] min-h-[32px] flex items-center justify-center ${p.is_verified ? 'text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/40' : 'text-neutral-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-neutral-800'}`}
                      >
                        {p.is_verified ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => setDeleteId(p.id)}
                        title="Delete listing"
                        className="p-1.5 text-neutral-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-neutral-800 rounded-lg transition min-w-[32px] min-h-[32px] flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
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

      {deleteId && (
        <ConfirmModal
          title="Delete Property"
          message="This will permanently delete the listing and all associated data. This cannot be undone."
          confirmLabel="Delete"
          onConfirm={confirmDelete}
          onCancel={() => setDeleteId(null)}
        />
      )}
    </div>
  )
}
