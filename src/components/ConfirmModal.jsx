import { AlertTriangle } from 'lucide-react'

export default function ConfirmModal({ title, message, confirmLabel = 'Confirm', onConfirm, onCancel, danger = true }) {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-800 rounded-2xl shadow-2xl w-full max-w-sm p-6 transition-colors">
        <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4 ${danger ? 'bg-red-100 dark:bg-red-950/60' : 'bg-blue-100 dark:bg-blue-950/60'}`}>
          <AlertTriangle className={`w-6 h-6 ${danger ? 'text-red-600 dark:text-red-400' : 'text-blue-600 dark:text-blue-400'}`} />
        </div>
        <h3 className="text-lg font-semibold text-neutral-900 dark:text-white text-center mb-2">{title}</h3>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 text-center mb-6">{message}</p>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className={`flex-1 py-2.5 rounded-xl text-sm font-semibold text-white transition ${danger ? 'bg-red-600 hover:bg-red-700 shadow-sm' : 'bg-blue-600 hover:bg-blue-700 shadow-sm'}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
