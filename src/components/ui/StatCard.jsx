import { TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { Box, Card, Skeleton, Stack, Typography } from '@mui/material'

export default function StatCard({
  label, value, sub, icon: Icon, iconBg, iconColor, trend, trendValue, loading,
}) {
  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Minus
  const trendColor = trend === 'up' ? 'text-emerald-600 dark:text-emerald-400' : trend === 'down' ? 'text-rose-500 dark:text-rose-400' : 'text-neutral-400 dark:text-neutral-500'

  if (loading) {
    return (
      <Card variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}><Skeleton variant="rounded" width={40} height={40} sx={{ mb: 1.5 }} /><Skeleton width={80} height={28} /><Skeleton width={112} height={16} /></Card>
    )
  }

  const renderValue = typeof value === 'number'
    ? (isNaN(value) ? '0' : value.toLocaleString())
    : (value ?? '0')

  return (
    <Card variant="outlined" sx={{ p: 2.5, borderRadius: 3, transition: 'box-shadow .2s', '&:hover': { boxShadow: 3 } }}>
      <div className={`w-10 h-10 ${iconBg} rounded-xl flex items-center justify-center mb-3 shadow-2xs`}>
        <Icon className={`w-5 h-5 ${iconColor}`} />
      </div>
      <Typography variant="h5" fontWeight={750} sx={{ fontVariantNumeric: 'tabular-nums' }}>{renderValue}</Typography>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      {(sub || trendValue) && (
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: .5 }}>
          {trendValue && (
            <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: .5, fontSize: '.75rem', color: trend === 'up' ? 'success.main' : trend === 'down' ? 'error.main' : 'text.secondary' }}>
              <TrendIcon className="w-3 h-3" />
              {trendValue}
            </Box>
          )}
          {sub && <Typography variant="caption" color="text.secondary">{sub}</Typography>}
        </Stack>
      )}
    </Card>
  )
}

