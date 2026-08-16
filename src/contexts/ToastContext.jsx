import React, { createContext, useContext, useRef, useState, useCallback } from 'react'
import { CheckCircle2, XCircle, AlertCircle, Info, X, Heart, Sparkles } from 'lucide-react'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const nextId = useRef(0)

  const add = useCallback((options, typeOverride = 'info') => {
    const id = ++nextId.current
    let toastItem = {}

    if (typeof options === 'string') {
      toastItem = {
        id,
        message: options,
        type: typeOverride,
        duration: 4000,
      }
    } else if (typeof options === 'object' && options !== null) {
      toastItem = {
        id,
        title: options.title,
        message: options.message || '',
        type: options.type || typeOverride,
        duration: options.duration ?? 4000,
        icon: options.icon,
        action: options.action, // { label: string, onClick: () => void }
      }
    }

    setToasts(t => [...t, toastItem])

    if (toastItem.duration > 0) {
      setTimeout(() => {
        setToasts(t => t.filter(x => x.id !== id))
      }, toastItem.duration)
    }

    return id
  }, [])

  const dismiss = useCallback((id) => {
    setToasts(t => t.filter(x => x.id !== id))
  }, [])

  const success = useCallback((message, options = {}) => {
    if (typeof options === 'object') {
      return add({ ...options, message: typeof message === 'string' ? message : options.message, type: 'success' })
    }
    return add(message, 'success')
  }, [add])

  const error = useCallback((message, options = {}) => {
    if (typeof options === 'object') {
      return add({ ...options, message: typeof message === 'string' ? message : options.message, type: 'error' })
    }
    return add(message, 'error')
  }, [add])

  const warning = useCallback((message, options = {}) => {
    if (typeof options === 'object') {
      return add({ ...options, message: typeof message === 'string' ? message : options.message, type: 'warning' })
    }
    return add(message, 'warning')
  }, [add])

  const info = useCallback((message, options = {}) => {
    if (typeof options === 'object') {
      return add({ ...options, message: typeof message === 'string' ? message : options.message, type: 'info' })
    }
    return add(message, 'info')
  }, [add])

  const iconMap = {
    success: CheckCircle2,
    error: XCircle,
    warning: AlertCircle,
    info: Info,
    favorite: Heart,
  }

  const styleMap = {
    success: {
      card: 'bg-white/95 dark:bg-neutral-900/95 border-emerald-200 dark:border-emerald-900/60 text-neutral-800 dark:text-neutral-100 shadow-emerald-500/10 dark:shadow-emerald-950/40',
      iconBox: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
      progressBar: 'bg-emerald-500',
    },
    error: {
      card: 'bg-white/95 dark:bg-neutral-900/95 border-rose-200 dark:border-rose-900/60 text-neutral-800 dark:text-neutral-100 shadow-rose-500/10 dark:shadow-rose-950/40',
      iconBox: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400',
      progressBar: 'bg-rose-500',
    },
    warning: {
      card: 'bg-white/95 dark:bg-neutral-900/95 border-amber-200 dark:border-amber-900/60 text-neutral-800 dark:text-neutral-100 shadow-amber-500/10 dark:shadow-amber-950/40',
      iconBox: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
      progressBar: 'bg-amber-500',
    },
    info: {
      card: 'bg-white/95 dark:bg-neutral-900/95 border-blue-200 dark:border-blue-900/60 text-neutral-800 dark:text-neutral-100 shadow-blue-500/10 dark:shadow-blue-950/40',
      iconBox: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',
      progressBar: 'bg-blue-500',
    },
  }

  return (
    <ToastContext.Provider value={{ toast: add, success, error, warning, info, dismiss }}>
      {children}
      {/* Toast floating container */}
      <div 
        id="toast-notifications-container" 
        className="fixed top-5 right-5 z-[9999] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        aria-live="polite"
      >
        {toasts.map(t => {
          const style = styleMap[t.type] || styleMap.info
          const IconComponent = t.icon || iconMap[t.type] || Info

          return (
            <div
              key={t.id}
              className={`flex items-start gap-3 p-4 rounded-2xl border shadow-xl backdrop-blur-md pointer-events-auto transition-all duration-300 transform translate-y-0 ${style.card}`}
              role="alert"
            >
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${style.iconBox}`}>
                <IconComponent className="w-4 h-4" />
              </div>

              <div className="flex-1 min-w-0 pr-1">
                {t.title && (
                  <h4 className="text-xs font-bold text-neutral-900 dark:text-white tracking-tight mb-0.5">
                    {t.title}
                  </h4>
                )}
                <p className="text-xs text-neutral-600 dark:text-neutral-300 font-medium leading-relaxed">
                  {t.message}
                </p>
                {t.action && (
                  <button
                    onClick={() => {
                      t.action.onClick?.()
                      dismiss(t.id)
                    }}
                    className="mt-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                  >
                    {t.action.label}
                  </button>
                )}
              </div>

              <button
                onClick={() => dismiss(t.id)}
                className="w-6 h-6 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center transition shrink-0"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
