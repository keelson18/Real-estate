export default function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center py-16 text-center px-4 ${className}`}>
      {Icon && (
        <div className="w-14 h-14 bg-neutral-100 dark:bg-neutral-800 rounded-2xl flex items-center justify-center mb-4">
          <Icon className="w-7 h-7 text-neutral-400 dark:text-neutral-500" />
        </div>
      )}
      <p className="text-base font-semibold text-neutral-800 dark:text-neutral-200 mb-1">{title}</p>
      {description && <p className="text-sm text-neutral-400 dark:text-neutral-500 max-w-xs mb-4">{description}</p>}
      {action}
    </div>
  )
}
