/** Format a number as compact currency: 1500000 → "$1.5M" */
export function formatCurrency(n) {
  const num = typeof n === 'number' && !isNaN(n) ? n : Number(n) || 0
  if (num >= 1_000_000) return `$${(num / 1_000_000).toFixed(1)}M`
  if (num >= 1_000) return `$${(num / 1_000).toFixed(0)}K`
  return `$${num.toLocaleString()}`
}

/** "3 minutes ago", "2 days ago", "Oct 4" style */
export function relativeTime(iso) {
  if (!iso) return '—'
  const time = new Date(iso).getTime()
  if (isNaN(time)) return '—'
  const diff = Date.now() - time
  if (diff < 60_000)     return 'Just now'
  if (diff < 3_600_000)  return `${Math.floor(diff / 60_000)}m ago`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)}d ago`
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/** "Jul 6, 2026" */
export function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

/** "Jul 6, 2026 at 2:34 PM" */
export function formatDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

/** Deterministic hue from a string — used for avatar background colours */
export function stringToHue(s) {
  const str = String(s || '')
  if (!str) return 210
  let h = 0
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) & 0xFFFF
  const finalHue = h % 360
  return isNaN(finalHue) ? 210 : Math.abs(finalHue)
}

export function initials(name) {
  if (!name) return '?'
  return String(name)
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() ?? '')
    .join('') || '?'
}

/** Clamp a page number to valid range */
export function clampPage(page, total, size) {
  const safeTotal = typeof total === 'number' && !isNaN(total) ? Math.max(0, total) : 0
  const safeSize = typeof size === 'number' && !isNaN(size) && size > 0 ? size : 10
  const safePage = typeof page === 'number' && !isNaN(page) ? page : 1
  const max = Math.max(1, Math.ceil(safeTotal / safeSize))
  return Math.min(Math.max(1, safePage), max)
}

