import React from 'react'
import { AlertCircle, RefreshCw, WifiOff, SearchX, ArrowLeft } from 'lucide-react'

export function ErrorState({
  title = 'Unable to load content',
  message = 'An error occurred while communicating with the server. Please check your connection and try again.',
  onRetry,
  retryLabel = 'Try Again',
  icon: CustomIcon,
  compact = false,
  className = '',
}) {
  const Icon = CustomIcon || AlertCircle

  if (compact) {
    return (
      <div className={`p-6 bg-rose-50/60 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/40 rounded-2xl text-center ${className}`}>
        <div className="w-10 h-10 bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400 rounded-xl flex items-center justify-center mx-auto mb-3">
          <Icon className="w-5 h-5" />
        </div>
        <h4 className="text-sm font-semibold text-neutral-900 dark:text-white mb-1">{title}</h4>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-sm mx-auto mb-4">{message}</p>
        {onRetry && (
          <button
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white dark:bg-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-750 text-neutral-800 dark:text-neutral-200 text-xs font-semibold rounded-xl border border-neutral-200 dark:border-neutral-700 shadow-xs transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {retryLabel}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className={`py-16 px-6 text-center max-w-lg mx-auto ${className}`}>
      <div className="w-16 h-16 bg-rose-50 dark:bg-rose-950/50 border border-rose-100 dark:border-rose-900/50 text-rose-500 dark:text-rose-400 rounded-3xl flex items-center justify-center mx-auto mb-5 shadow-xs">
        <Icon className="w-8 h-8" />
      </div>
      <h3 className="text-xl font-bold text-neutral-900 dark:text-white mb-2">{title}</h3>
      <p className="text-sm text-neutral-500 dark:text-neutral-400 mb-6 leading-relaxed">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 active:scale-[.98] text-white text-sm font-semibold rounded-xl transition shadow-lg shadow-blue-500/20"
        >
          <RefreshCw className="w-4 h-4" />
          {retryLabel}
        </button>
      )}
    </div>
  )
}

export function PropertyGridError({ onRetry, error, title = 'Failed to load properties' }) {
  return (
    <div className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200/80 dark:border-neutral-800 p-8 sm:p-12 text-center my-6 shadow-sm">
      <div className="w-14 h-14 bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-rose-100 dark:border-rose-900/50">
        <WifiOff className="w-7 h-7" />
      </div>
      <h3 className="text-lg font-bold text-neutral-900 dark:text-white mb-1.5">{title}</h3>
      <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-md mx-auto mb-6 leading-relaxed">
        {error || 'We could not fetch the latest property listings from the server. This may be due to a temporary network disruption.'}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {onRetry && (
          <button
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition shadow-md shadow-blue-500/20 active:scale-[.98]"
          >
            <RefreshCw className="w-4 h-4" />
            Reload Listings
          </button>
        )}
      </div>
    </div>
  )
}
