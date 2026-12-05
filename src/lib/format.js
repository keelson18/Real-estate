/**
 * Map of supported currency codes to their display symbol. Ghana-first: the
 * platform defaults to Ghanaian cedis (GHS) but listings carry a currency so
 * the formatter stays correct if a listing is priced in another currency.
 */
export const CURRENCY_SYMBOLS = {
  GHS: 'GH₵',
  USD: '$',
  EUR: '€',
  GBP: '£',
  NGN: '₦',
}

export function currencySymbol(currency = 'GHS') {
  return CURRENCY_SYMBOLS[String(currency || 'GHS').toUpperCase()] || String(currency || '').toUpperCase()
}

/**
 * Format a number as currency. Defaults to compact notation for large values
 * (1500000 → "GH₵1.5M"). Pass `{ compact: false }` for a fully grouped value.
 */
export function formatCurrency(n, options = {}) {
  const { currency = 'GHS', compact = true } = options
  const num = typeof n === 'number' && !isNaN(n) ? n : Number(n) || 0
  const symbol = currencySymbol(currency)
  if (compact) {
    if (num >= 1_000_000_000) return `${symbol}${(num / 1_000_000_000).toFixed(1)}B`
    if (num >= 1_000_000) return `${symbol}${(num / 1_000_000).toFixed(1)}M`
    if (num >= 1_000) return `${symbol}${(num / 1_000).toFixed(0)}K`
  }
  return `${symbol}${num.toLocaleString('en-GH', { maximumFractionDigits: 0 })}`
}

const RENTAL_FREQUENCY_LABELS = {
  daily: 'day',
  weekly: 'week',
  monthly: 'month',
  quarterly: 'quarter',
  semi_annual: '6 months',
  annual: 'year',
}

/** Human-readable rental period suffix, e.g. "month" for `monthly`. */
export function rentalPeriodLabel(frequency) {
  return RENTAL_FREQUENCY_LABELS[frequency] || 'month'
}

const TRANSACTION_LABELS = {
  sale: 'For Sale',
  rent: 'For Rent',
  lease: 'For Lease',
  short_let: 'Short Let',
}

export function transactionTypeLabel(transactionType) {
  return TRANSACTION_LABELS[transactionType] || String(transactionType || '').replace(/_/g, ' ')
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

