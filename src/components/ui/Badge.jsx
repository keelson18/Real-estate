import { ROLE_LABELS, STATUS_LABELS, TRANSACTION_TYPE_LABELS } from '../../lib/constants'

const VARIANT_CLASSES = {
  blue:    'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 dark:border dark:border-blue-850',
  green:   'bg-green-100 text-green-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border dark:border-emerald-850',
  red:     'bg-red-100 text-red-700 dark:bg-rose-950/60 dark:text-rose-300 dark:border dark:border-rose-850',
  yellow:  'bg-yellow-100 text-yellow-700 dark:bg-amber-950/60 dark:text-amber-300 dark:border dark:border-amber-850',
  orange:  'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300 dark:border dark:border-orange-850',
  teal:    'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 dark:border dark:border-teal-850',
  slate:   'bg-slate-100 text-slate-700 dark:bg-neutral-800 dark:text-neutral-300 dark:border dark:border-neutral-700',
  sky:     'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 dark:border dark:border-sky-850',
  emerald: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border dark:border-emerald-850',
  violet:  'bg-violet-100 text-violet-700 dark:bg-purple-950/60 dark:text-purple-300 dark:border dark:border-purple-850',
}

const SIZE_CLASSES = {
  sm: 'text-xs px-2 py-0.5',
  md: 'text-sm px-2.5 py-1',
}

export default function Badge({ label, variant = 'slate', size = 'sm', className = '' }) {
  const colors = { blue: 'info', green: 'success', emerald: 'success', red: 'error', yellow: 'warning', orange: 'warning', teal: 'info', sky: 'info', violet: 'secondary', slate: 'default' }
  return <Chip label={label} size={size === 'md' ? 'medium' : 'small'} color={colors[variant] || 'default'} variant="outlined" className={className} sx={{ textTransform: 'capitalize', fontWeight: 650, height: size === 'md' ? 28 : 23 }} />
}

// Pre-built semantic badges
export function RoleBadge({ role }) {
  const map = {
    buyer: 'blue', renter: 'sky', owner: 'emerald', agent: 'violet',
    agency: 'teal', admin: 'red', super_admin: 'orange',
  }
  return <Badge label={ROLE_LABELS[role] ?? role} variant={map[role] ?? 'slate'} />
}

export function StatusBadge({ status }) {
  const map = {
    draft: 'slate', available: 'emerald', rented: 'orange', sold: 'slate',
    reserved: 'violet', archived: 'slate', pending: 'yellow',
    accepted: 'emerald', rejected: 'red', completed: 'blue', cancelled: 'slate',
    sent: 'emerald', delivered: 'blue', queued: 'yellow', failed: 'red',
    skipped: 'slate', active: 'emerald', suspended: 'red',
  }
  return <Badge label={STATUS_LABELS[status] ?? status} variant={map[status] ?? 'slate'} />
}

export function TransactionBadge({ type }) {
  const variant = { sale: 'red', rent: 'teal', lease: 'blue', short_let: 'violet' }[type] ?? 'slate'
  return <Badge label={TRANSACTION_TYPE_LABELS[type] ?? type} variant={variant} />
}

export function ChannelBadge({ channel }) {
  return <Badge label={channel ? channel.toUpperCase() : ''} variant={channel === 'sms' ? 'blue' : 'green'} size="sm" />
}
import { Chip } from '@mui/material'
