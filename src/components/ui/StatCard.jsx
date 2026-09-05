import { TrendingUp, TrendingDown, Minus } from 'lucide-react'

export default function StatCard({
  label, value, sub, icon: Icon, iconBg, iconColor, trend, trendValue, loading,
}) {
  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Minus
  const trendColor = trend === 'up' ? 'text-emerald-600 dark:text-emerald-400' : trend === 'down' ? 'text-rose-500 dark:text-rose-400' : 'text-neutral-400 dark:text-neutral-500'

  if (loading) {
    return (
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-5 animate-pulse">
        <div className="w-10 h-10 bg-neutral-100 dark:bg-neutral-800 rounded-xl mb-3" />
        <div className="h-7 bg-neutral-100 dark:bg-neutral-800 rounded w-20 mb-1" />
        <div className="h-3 bg-neutral-100 dark:bg-neutral-800 rounded w-28" />
      </div>
    )
  }

  const renderValue = typeof value === 'number'
    ? (isNaN(value) ? '0' : value.toLocaleString())
    : (value ?? '0')

  return (
    <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-5 hover:shadow-md transition-shadow">
      <div className={`w-10 h-10 ${iconBg} rounded-xl flex items-center justify-center mb-3 shadow-2xs`}>
        <Icon className={`w-5 h-5 ${iconColor}`} />
      </div>
      <div className="text-2xl font-bold text-neutral-900 dark:text-white tabular-nums">{renderValue}</div>
      <div className="text-xs font-medium text-neutral-600 dark:text-neutral-400 mt-0.5">{label}</div>
      {(sub || trendValue) && (
        <div className="flex items-center gap-1.5 mt-1">
          {trendValue && (
            <span className={`flex items-center gap-0.5 text-xs font-medium ${trendColor}`}>
              <TrendIcon className="w-3 h-3" />
              {trendValue}
            </span>
          )}
          {sub && <span className="text-xs text-neutral-400 dark:text-neutral-500">{sub}</span>}
        </div>
      )}
    </div>
  )
}

