import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, Cell, PieChart, Pie,
} from 'recharts'
import { alpha } from '@mui/material'
import { blue, teal, amber, emerald, rose, neutral } from '../../theme'

const AXIS_STYLE = { fontSize: 12, fill: 'currentColor' }

function ChartFrame({ title, subtitle, children }) {
  return (
    <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 transition-colors p-5">
      <div className="mb-4">
        <h3 className="text-sm font-bold text-neutral-900 dark:text-white">{title}</h3>
        {subtitle && <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}

/**
 * Daily sign-ups over the last N days, from the profile list already fetched
 * by the overview page.
 */
export function SignUpTrendCard({ users, loading }) {
  const data = (() => {
    const days = 14
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    start.setDate(start.getDate() - (days - 1))
    const startMs = start.getTime()
    const buckets = Array.from({ length: days }, (_, i) => {
      const d = new Date(startMs + i * 86400000)
      return { label: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), signups: 0 }
    })
    for (const u of users || []) {
      const created = new Date(u.created_at)
      if (isNaN(created)) continue
      const idx = Math.floor((created.getTime() - startMs) / 86400000)
      if (idx >= 0 && idx < days) buckets[idx].signups += 1
    }
    return buckets
  })()

  return (
    <ChartFrame title="New sign-ups" subtitle="Last 14 days">
      {loading ? (
        <div className="h-52 rounded-xl bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
      ) : (
        <div className="h-52 text-neutral-400 dark:text-neutral-500">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="signupFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={blue[500]} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={blue[500]} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={neutral[200]} strokeOpacity={0.5} vertical={false} />
              <XAxis dataKey="label" tick={AXIS_STYLE} tickLine={false} axisLine={false} interval="preserveStartEnd" />
              <YAxis tick={AXIS_STYLE} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip
                cursor={{ stroke: blue[400], strokeDasharray: '4 4' }}
                contentStyle={{ borderRadius: 12, border: `1px solid ${neutral[200]}`, fontSize: 13 }}
              />
              <Area type="monotone" dataKey="signups" name="Sign-ups" stroke={blue[500]} strokeWidth={2.5} fill="url(#signupFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartFrame>
  )
}

/**
 * Accounts per role, from the profile list.
 */
export function RoleDistributionCard({ users, loading }) {
  const data = (() => {
    const counts = {}
    for (const u of users || []) {
      const role = u.role || 'buyer'
      counts[role] = (counts[role] || 0) + 1
    }
    return Object.entries(counts)
      .map(([role, count]) => ({ role, count }))
      .sort((a, b) => b.count - a.count)
  })()

  const ROLE_COLORS = {
    buyer: blue[500], renter: teal[500], owner: emerald[500],
    agent: amber[500], agency: rose[500], admin: neutral[700], super_admin: neutral[900],
  }

  return (
    <ChartFrame title="Accounts by role" subtitle="All registered users">
      {loading ? (
        <div className="h-52 rounded-xl bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
      ) : data.length === 0 ? (
        <p className="h-52 grid place-items-center text-sm text-neutral-400">No users yet</p>
      ) : (
        <div className="h-52 text-neutral-400 dark:text-neutral-500">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={neutral[200]} strokeOpacity={0.5} vertical={false} />
              <XAxis dataKey="role" tick={AXIS_STYLE} tickLine={false} axisLine={false} />
              <YAxis tick={AXIS_STYLE} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip contentStyle={{ borderRadius: 12, border: `1px solid ${neutral[200]}`, fontSize: 13 }} cursor={{ fill: alpha(blue[500], 0.06) }} />
              <Bar dataKey="count" name="Users" radius={[6, 6, 0, 0]}>
                {data.map(({ role }) => (
                  <Cell key={role} fill={ROLE_COLORS[role] || blue[500]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartFrame>
  )
}

/**
 * Verified vs unverified vs suspended listings, from the properties list.
 */
export function PropertyStatusCard({ stats, loading }) {
  const data = [
    { name: 'Verified', value: Number(stats?.verifiedProperties) || 0, fill: emerald[500] },
    { name: 'Unverified', value: Math.max(0, (Number(stats?.totalProperties) || 0) - (Number(stats?.verifiedProperties) || 0)), fill: amber[400] },
    { name: 'Available', value: Number(stats?.availableProperties) || 0, fill: blue[500] },
  ].filter((d) => d.value > 0)

  return (
    <ChartFrame title="Listings health" subtitle="Verification and availability">
      {loading ? (
        <div className="h-52 rounded-xl bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
      ) : data.length === 0 ? (
        <p className="h-52 grid place-items-center text-sm text-neutral-400">No listings yet</p>
      ) : (
        <div className="h-52 text-neutral-400 dark:text-neutral-500">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={2} strokeWidth={0}>
                {data.map((d) => <Cell key={d.name} fill={d.fill} />)}
              </Pie>
              <Tooltip contentStyle={{ borderRadius: 12, border: `1px solid ${neutral[200]}`, fontSize: 13 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartFrame>
  )
}
