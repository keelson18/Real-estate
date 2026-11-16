import { useState, useEffect, useCallback } from 'react'
import { Search, SlidersHorizontal, RefreshCw, X, Users, Eye, Ban, BadgeCheck } from 'lucide-react'
import { profilesApi, adminApi } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import { useAuth } from '../../contexts/AuthContext'
import { writeAuditLog } from '../../lib/audit'
import { AUDIT_ACTIONS, DEFAULT_PAGE_SIZE } from '../../lib/constants'
import { formatDate, relativeTime } from '../../lib/format'
import { Th, Avatar } from '../../components/ui/Table'
import { RoleBadge, StatusBadge } from '../../components/ui/Badge'
import { SkeletonTable } from '../../components/ui/Skeleton'
import EmptyState from '../../components/ui/EmptyState'
import Pagination from '../../components/ui/Pagination'
import UserDetailModal from './UserDetailModal'

export default function UserManagement() {
  const { profile: adminProfile } = useAuth()
  const { success, error: toastError } = useToast()
  const [users, setUsers] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [sortKey, setSortKey] = useState('created_at')
  const [sortDir, setSortDir] = useState('desc')
  const [filters, setFilters] = useState({ search: '', role: '', status: '', verified: '' })
  const [showFilters, setShowFilters] = useState(false)
  const [selectedUser, setSelectedUser] = useState(null)

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    try {
      const data = await profilesApi.list()
      let filtered = data || []
      if (filters.search.trim()) {
        const q = filters.search.trim().toLowerCase()
        filtered = filtered.filter(u => u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q))
      }
      if (filters.role) {
        filtered = filtered.filter(u => u.role === filters.role)
      }
      if (filters.status === 'active') filtered = filtered.filter(u => u.is_active !== false)
      if (filters.status === 'suspended') filtered = filtered.filter(u => u.is_active === false)
      if (filters.verified === 'full') filtered = filtered.filter(u => Boolean(u.email_verified ?? u.is_verified))
      if (filters.verified === 'partial') filtered = filtered.filter(u => !Boolean(u.email_verified ?? u.is_verified))

      setUsers(filtered)
      setTotal(filtered.length)
    } catch (err) {
      toastError(err.message)
    }
    setLoading(false)
  }, [filters, sortKey, sortDir, page, pageSize])

  useEffect(() => { fetchUsers() }, [fetchUsers])

  useEffect(() => { setPage(1) }, [filters, sortKey, sortDir])

  const handleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
  }

  const toggleActive = async (u) => {
    try {
      const nextActive = !u.is_active
      await profilesApi.update(u.id, { is_active: nextActive })
      success(u.is_active ? `${u.name} suspended` : `${u.name} restored`)
      setUsers(prev => prev.map(x => x.id === u.id ? { ...x, is_active: nextActive } : x))
      if (selectedUser?.id === u.id) setSelectedUser({ ...u, is_active: nextActive })
    } catch (err) {
      toastError(err.message)
    }
  }

  const updateFilter = (key, value) => setFilters(f => ({ ...f, [key]: value }))
  const clearFilters = () => setFilters({ search: '', role: '', status: '', verified: '' })
  const hasActiveFilters = !!(filters.role || filters.status || filters.verified)

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-7xl 2xl:max-w-[1600px] mx-auto w-full">
      {/* Header */}
      <div className="flex flex-wrap items-start gap-3 justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">User Management</h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
            {loading ? 'Loading…' : `${(Number(total) || 0).toLocaleString()} user${total !== 1 ? 's' : ''}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchUsers}
            className="p-2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition min-w-[38px] min-h-[38px] flex items-center justify-center"
            title="Refresh"
          >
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

      {/* Search + Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input
            type="text"
            placeholder="Search name or email…"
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
              { label: 'Role',   key: 'role',     opts: [['buyer','Buyer'],['owner','Owner'],['admin','Admin']] },
              { label: 'Status', key: 'status',   opts: [['active','Active'],['suspended','Suspended']] },
              { label: 'Verified', key: 'verified', opts: [['full','Fully Verified'],['partial','Partially Verified']] },
            ].map(({ label, key, opts }) => (
              <div key={key} className="flex flex-col gap-1 min-w-36">
                <label className="text-xs font-medium text-neutral-500 dark:text-neutral-400">{label}</label>
                <select
                  value={filters[key]}
                  onChange={e => updateFilter(key, e.target.value)}
                  className="px-3 py-2 border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                >
                  <option value="">All</option>
                  {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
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

      {/* Table */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 overflow-hidden transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/40">
              <tr>
                <th className="pl-5 py-3 w-10" />
                <Th label="Name"        sortKey="name"        activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <Th label="Email"       sortKey="email"       activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <Th label="Role"        sortKey="role"        activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <Th label="Verified" />
                <Th label="Status" />
                <Th label="Joined"      sortKey="created_at"  activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <Th label="Last Active" sortKey="last_active" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <Th label="Actions" srOnly />
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-50 dark:divide-neutral-800/60">
              {loading ? (
                <SkeletonTable rows={pageSize > 10 ? 10 : pageSize} />
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <EmptyState icon={Users} title="No users found" description="Try adjusting your filters or search query." />
                  </td>
                </tr>
              ) : users.map(u => {
                const fullyVerified = Boolean(u.email_verified ?? u.is_verified)
                return (
                  <tr key={u.id} className="hover:bg-neutral-50/60 dark:hover:bg-neutral-800/40 transition-colors group">
                    <td className="pl-5 py-3.5">
                      <Avatar name={u.name} size="sm" />
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-sm font-semibold text-neutral-900 dark:text-white whitespace-nowrap">{u.name}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-sm text-neutral-500 dark:text-neutral-400 truncate max-w-[200px] block">{u.email}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <RoleBadge role={u.role} />
                    </td>
                    <td className="py-3.5 px-4">
                      {fullyVerified
                        ? <span className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium"><BadgeCheck className="w-3.5 h-3.5" />Full</span>
                        : <span className="text-xs text-neutral-400 dark:text-neutral-500">Partial</span>
                      }
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={u.is_active ? 'active' : 'suspended'} />
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-xs text-neutral-500 dark:text-neutral-400 whitespace-nowrap">{formatDate(u.created_at)}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-xs text-neutral-400 dark:text-neutral-500 whitespace-nowrap">{relativeTime(u.last_active)}</span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => setSelectedUser(u)}
                          title="View details"
                          className="p-1.5 text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 rounded-lg transition"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {u.role !== 'admin' && (
                          <button
                            onClick={() => toggleActive(u)}
                            title={u.is_active ? 'Suspend' : 'Restore'}
                            className={`p-1.5 rounded-lg transition ${
                              u.is_active
                                ? 'text-neutral-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60'
                                : 'text-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/60'
                            }`}
                          >
                            <Ban className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="border-t border-neutral-100 dark:border-neutral-800 px-4">
          <Pagination
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={setPage}
            onPageSizeChange={s => { setPageSize(s); setPage(1) }}
          />
        </div>
      </div>

      {selectedUser && (
        <UserDetailModal
          user={selectedUser}
          onClose={() => setSelectedUser(null)}
          onUpdated={updated => {
            setUsers(prev => prev.map(u => u.id === updated.id ? updated : u))
            setSelectedUser(updated)
          }}
          onToggleActive={toggleActive}
        />
      )}
    </div>
  )
}
