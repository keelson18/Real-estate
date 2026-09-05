import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { PAGE_SIZES } from '../../lib/constants'

export default function Pagination({ page = 1, pageSize = 10, total = 0, onPageChange, onPageSizeChange }) {
  const safeTotal = typeof total === 'number' && !isNaN(total) ? Math.max(0, total) : Number(total) || 0
  const safePageSize = typeof pageSize === 'number' && !isNaN(pageSize) && pageSize > 0 ? pageSize : Number(pageSize) || 10
  const totalPages = Math.max(1, Math.ceil(safeTotal / safePageSize))
  const safePage = typeof page === 'number' && !isNaN(page) ? Math.max(1, Math.min(page, totalPages)) : 1

  const from = safeTotal === 0 ? 0 : (safePage - 1) * safePageSize + 1
  const to = Math.min(safePage * safePageSize, safeTotal)

  const pages = []
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i)
  } else {
    pages.push(1)
    if (safePage > 3) pages.push('…')
    for (let i = Math.max(2, safePage - 1); i <= Math.min(totalPages - 1, safePage + 1); i++) pages.push(i)
    if (safePage < totalPages - 2) pages.push('…')
    pages.push(totalPages)
  }

  const btn = (onClick, disabled, children, title) => (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="w-8 h-8 flex items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed transition text-sm"
    >
      {children}
    </button>
  )

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3 px-1">
      <span className="text-xs text-neutral-500 dark:text-neutral-400">
        {safeTotal === 0 ? 'No results' : `${from}–${to} of ${safeTotal}`}
      </span>
      <div className="flex items-center gap-1">
        {btn(() => onPageChange?.(1), safePage === 1, <ChevronsLeft className="w-3.5 h-3.5" />, 'First page')}
        {btn(() => onPageChange?.(safePage - 1), safePage === 1, <ChevronLeft className="w-3.5 h-3.5" />, 'Previous page')}

        {pages.map((p, i) =>
          p === '…' ? (
            <span key={`e${i}`} className="w-8 text-center text-neutral-400 dark:text-neutral-500 text-sm">…</span>
          ) : (
            <button
              key={p}
              onClick={() => onPageChange?.(p)}
              className={`w-8 h-8 rounded-lg text-sm font-medium transition ${
                p === safePage
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'
              }`}
            >
              {p}
            </button>
          )
        )}

        {btn(() => onPageChange?.(safePage + 1), safePage === totalPages, <ChevronRight className="w-3.5 h-3.5" />, 'Next page')}
        {btn(() => onPageChange?.(totalPages), safePage === totalPages, <ChevronsRight className="w-3.5 h-3.5" />, 'Last page')}
      </div>
      {onPageSizeChange && (
        <select
          value={safePageSize}
          onChange={e => { onPageSizeChange(Number(e.target.value)); onPageChange?.(1) }}
          className="text-xs border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {PAGE_SIZES.map(s => <option key={s} value={s}>{s} per page</option>)}
        </select>
      )}
    </div>
  )
}
