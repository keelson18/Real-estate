import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Users, Building2, Bell, Shield,
  Activity, BadgeCheck, Clock, Layers, Server, Database, CheckCircle2,
} from 'lucide-react'
import { adminApi, profilesApi, architectureApi } from '../../services/api'
import StatCard from '../../components/ui/StatCard'
import { StatusBadge, ChannelBadge } from '../../components/ui/Badge'
import { relativeTime } from '../../lib/format'

export default function AdminOverview() {
  const [stats, setStats] = useState(null)
  const [recentLogs, setRecentLogs] = useState([])
  const [recentUsers, setRecentUsers] = useState([])
  const [archStatus, setArchStatus] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => { fetchAll() }, [])

  const fetchAll = async () => {
    setLoading(true)
    try {
      const [statsData, logsData, usersData, archData] = await Promise.all([
        adminApi.getStats().catch(() => null),
        adminApi.getNotificationLogs().catch(() => []),
        profilesApi.list().catch(() => []),
        architectureApi.getStatus().catch(() => null),
      ])

      if (statsData) setStats(statsData)
      setRecentLogs((logsData || []).slice(0, 6))
      setRecentUsers((usersData || []).slice(0, 5))
      if (archData) setArchStatus(archData)
    } catch (_) {}
    setLoading(false)
  }

  const totalNotifs = Number(stats?.totalNotifications) || 0
  const failedNotifs = Number(stats?.failedNotifications) || 0
  const totalProps = Number(stats?.totalProperties) || 0
  const verifiedProps = Number(stats?.verifiedProperties) || 0
  const totalUsersCount = Number(stats?.totalUsers) || 0
  const activeUsersCount = Number(stats?.activeUsers) || 0

  const deliveryRate = totalNotifs > 0
    ? Math.round(((totalNotifs - failedNotifs) / totalNotifs) * 100)
    : null

  const suspendedCount = stats ? Math.max(0, totalUsersCount - activeUsersCount) : '…'
  const verifiedPercent = totalProps > 0 ? Math.round((verifiedProps / totalProps) * 100) : 0

  return (
    <div className="p-4 sm:p-6 space-y-6 sm:space-y-8 max-w-7xl 2xl:max-w-[1600px] mx-auto w-full">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Dashboard Overview</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">Platform health at a glance</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard label="Total Users"       value={stats?.totalUsers ?? '…'}
          sub={`${stats?.activeUsers ?? 0} active`}
          icon={Users} iconBg="bg-blue-50 dark:bg-blue-950/60" iconColor="text-blue-600 dark:text-blue-400"
          trend="up" trendValue={`+${stats?.newUsersThisWeek ?? 0} this week`}
          loading={loading} />
        <StatCard label="Total Properties"  value={stats?.totalProperties ?? '…'}
          sub={`${stats?.availableProperties ?? 0} available`}
          icon={Building2} iconBg="bg-emerald-50 dark:bg-emerald-950/60" iconColor="text-emerald-600 dark:text-emerald-400"
          loading={loading} />
        <StatCard label="Verified Listings" value={stats?.verifiedProperties ?? '…'}
          sub={stats ? `${verifiedPercent}% of all` : ''}
          icon={BadgeCheck} iconBg="bg-teal-50 dark:bg-teal-950/60" iconColor="text-teal-600 dark:text-teal-400"
          loading={loading} />
        <StatCard label="Notifications Sent" value={stats?.totalNotifications ?? '…'}
          sub={`${stats?.failedNotifications ?? 0} failed`}
          icon={Bell} iconBg="bg-orange-50 dark:bg-orange-950/60" iconColor="text-orange-600 dark:text-orange-400"
          trend={stats?.failedNotifications ? 'down' : 'neutral'}
          loading={loading} />
        <StatCard label="Pending Viewings"   value={stats?.pendingViewingRequests ?? '…'}
          sub="awaiting owner response"
          icon={Clock} iconBg="bg-yellow-50 dark:bg-yellow-950/60" iconColor="text-yellow-600 dark:text-yellow-400"
          loading={loading} />
        <StatCard label="Total Messages"     value={stats?.totalMessages ?? '…'}
          sub="across all threads"
          icon={Activity} iconBg="bg-sky-50 dark:bg-sky-950/60" iconColor="text-sky-600 dark:text-sky-400"
          loading={loading} />
        <StatCard label="Suspended Accounts" value={suspendedCount}
          sub="accounts restricted"
          icon={Shield} iconBg="bg-red-50 dark:bg-red-950/60" iconColor="text-red-600 dark:text-red-400"
          trend={(typeof suspendedCount === 'number' && suspendedCount > 0) ? 'down' : 'neutral'}
          loading={loading} />
        <StatCard label="Delivery Rate"      value={deliveryRate != null ? `${deliveryRate}%` : '—'}
          sub="SMS & WhatsApp"
          icon={Activity} iconBg="bg-sky-50 dark:bg-sky-950/60" iconColor="text-sky-600 dark:text-sky-400"
          trend={deliveryRate != null && deliveryRate >= 90 ? 'up' : deliveryRate != null ? 'down' : 'neutral'}
          loading={loading} />
      </div>

      {/* Bottom two-column section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent notifications */}
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 transition-colors">
          <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100 dark:border-neutral-800">
            <h2 className="font-semibold text-neutral-900 dark:text-white flex items-center gap-2 text-sm">
              <Bell className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Recent Notifications
            </h2>
            <Link to="/admin/notifications" className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium">View all</Link>
          </div>
          {loading ? (
            <div className="divide-y divide-neutral-50 dark:divide-neutral-800">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="px-5 py-3.5 animate-pulse flex gap-3">
                  <div className="flex-1 space-y-2">
                    <div className="h-3 bg-neutral-100 dark:bg-neutral-800 rounded w-3/4" />
                    <div className="h-2.5 bg-neutral-100 dark:bg-neutral-800 rounded w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : recentLogs.length === 0 ? (
            <p className="text-center py-10 text-sm text-neutral-400 dark:text-neutral-500">No notifications yet</p>
          ) : (
            <div className="divide-y divide-neutral-50 dark:divide-neutral-800">
              {recentLogs.map(log => (
                <div key={log.id} className="px-5 py-3.5 flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-neutral-700 dark:text-neutral-300 line-clamp-1">{log.message}</p>
                    <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5">{relativeTime(log.created_at)}</p>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <ChannelBadge channel={log.channel} />
                    <StatusBadge status={log.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent sign-ups */}
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 transition-colors">
          <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100 dark:border-neutral-800">
            <h2 className="font-semibold text-neutral-900 dark:text-white flex items-center gap-2 text-sm">
              <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Recent Sign-ups
            </h2>
            <Link to="/admin/users" className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium">View all</Link>
          </div>
          {loading ? (
            <div className="divide-y divide-neutral-50 dark:divide-neutral-800">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="px-5 py-3.5 animate-pulse flex gap-3 items-center">
                  <div className="w-8 h-8 bg-neutral-100 dark:bg-neutral-800 rounded-full shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 bg-neutral-100 dark:bg-neutral-800 rounded w-1/2" />
                    <div className="h-2.5 bg-neutral-100 dark:bg-neutral-800 rounded w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : recentUsers.length === 0 ? (
            <p className="text-center py-10 text-sm text-neutral-400 dark:text-neutral-500">No users yet</p>
          ) : (
            <div className="divide-y divide-neutral-50 dark:divide-neutral-800">
              {recentUsers.map(u => (
                <div key={u.id} className="px-5 py-3.5 flex items-center gap-3">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                    style={{ backgroundColor: `hsl(${u.id.charCodeAt(0) * 7 % 360},55%,48%)` }}
                  >
                    {u.name?.charAt(0).toUpperCase() ?? '?'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-neutral-800 dark:text-neutral-200 truncate">{u.name}</div>
                    <div className="text-xs text-neutral-400 dark:text-neutral-500 truncate">{u.email}</div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <StatusBadge status={u.role} />
                    <span className="text-xs text-neutral-400 dark:text-neutral-500">{relativeTime(u.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3-Tier Architecture Health Status */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-6 transition-colors">
        <div className="flex items-center justify-between pb-4 border-b border-neutral-100 dark:border-neutral-800 mb-5 flex-wrap gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-lg flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-neutral-900 dark:text-white text-sm">3-Tier Architecture Health</h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">Separation of Presentation, Logic, and Data Tiers</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Active 3-Tier Mode
          </span>
          <Link
            to="/admin/settings"
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 transition"
          >
            <Database className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Supabase Migration Center</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl border border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/40">
            <div className="flex items-center gap-2 text-neutral-800 dark:text-neutral-200 font-semibold text-xs mb-1">
              <div className="w-2 h-2 rounded-full bg-blue-600"></div>
              Tier 1: Presentation Layer
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-2">React 18 SPA + Vite</p>
            <div className="text-xs text-neutral-600 dark:text-neutral-300 space-y-1">
              <div>• Protocol: HTTP REST Client</div>
              <div>• Base URL: <code className="bg-white dark:bg-neutral-800 px-1.5 py-0.5 rounded border border-neutral-200 dark:border-neutral-700 text-[11px]">/api</code></div>
              <div>• Client: Centralized API Gateway</div>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/40">
            <div className="flex items-center gap-2 text-neutral-800 dark:text-neutral-200 font-semibold text-xs mb-1">
              <div className="w-2 h-2 rounded-full bg-indigo-600"></div>
              Tier 2: Business Logic Layer
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-2">Node.js + Express Controller Service</p>
            <div className="text-xs text-neutral-600 dark:text-neutral-300 space-y-1">
              <div>• Architecture: Domain Controllers & Services</div>
              <div>• Security: Auth & Role Validation Middleware</div>
              <div>• Endpoints: 20+ API Route Handlers</div>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/40">
            <div className="flex items-center gap-2 text-neutral-800 dark:text-neutral-200 font-semibold text-xs mb-1">
              <div className="w-2 h-2 rounded-full bg-emerald-600"></div>
              Tier 3: Persistence / Data Layer
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-2">
              {archStatus?.tiers?.data?.provider || 'Supabase PostgreSQL / DataStore'}
            </p>
            <div className="text-xs text-neutral-600 dark:text-neutral-300 space-y-1">
              <div>• Status: <span className="font-semibold text-emerald-600 dark:text-emerald-400">{archStatus?.tiers?.data?.status || 'Online'}</span></div>
              <div>• Mode: {archStatus?.tiers?.data?.mode || 'Unified Repository'}</div>
              <div>• Total Collections: 8 Entities</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
