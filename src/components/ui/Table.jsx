import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react'

export function SortIcon({ active, dir }) {
  if (!active) return <ChevronsUpDown className="w-3.5 h-3.5 text-neutral-300 dark:text-neutral-600 shrink-0" />
  return dir === 'asc'
    ? <ChevronUp   className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
    : <ChevronDown className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
}

export function Th({ label, sortKey, activeSortKey, sortDir, onSort, className = '', srOnly }) {
  const sortable = !!sortKey && !!onSort
  return (
    <th
      scope="col"
      onClick={sortable ? () => onSort(sortKey) : undefined}
      className={`text-left py-3 px-4 text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide whitespace-nowrap select-none ${sortable ? 'cursor-pointer hover:text-neutral-800 dark:hover:text-neutral-200' : ''} ${className}`}
    >
      {srOnly ? (
        <span className="sr-only">{label}</span>
      ) : (
        <span className="flex items-center gap-1">
          {label}
          {sortable && sortKey && (
            <SortIcon active={activeSortKey === sortKey} dir={sortDir ?? 'asc'} />
          )}
        </span>
      )}
    </th>
  )
}

export function Avatar({ name, size = 'md' }) {
  const s = String(name || '?')
  const hue = Math.abs(s.split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) & 0xffff, 0)) % 360
  const sizeClass = { sm: 'w-7 h-7 text-xs', md: 'w-9 h-9 text-sm', lg: 'w-12 h-12 text-base' }[size] || 'w-9 h-9 text-sm'
  const initials = s.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase() ?? '').join('') || '?'
  return (
    <div
      className={`${sizeClass} rounded-full flex items-center justify-center font-bold text-white shrink-0 shadow-2xs`}
      style={{ backgroundColor: `hsl(${isNaN(hue) ? 210 : hue},55%,48%)` }}
    >
      {initials}
    </div>
  )
}
