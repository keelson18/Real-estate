export function Skeleton({ className = '', rows = 1 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className={`animate-pulse bg-neutral-100 dark:bg-neutral-800 rounded-xl ${className}`} />
      ))}
    </>
  )
}

export function SkeletonCard() {
  return (
    <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-5 space-y-3 animate-pulse">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-neutral-100 dark:bg-neutral-800 rounded-xl" />
        <div className="flex-1 space-y-2">
          <div className="h-3 bg-neutral-100 dark:bg-neutral-800 rounded w-2/3" />
          <div className="h-2.5 bg-neutral-100 dark:bg-neutral-800 rounded w-1/3" />
        </div>
      </div>
      <div className="h-8 bg-neutral-100 dark:bg-neutral-800 rounded" />
      <div className="h-2.5 bg-neutral-100 dark:bg-neutral-800 rounded w-1/2" />
    </div>
  )
}

export function SkeletonRow() {
  return (
    <tr className="animate-pulse">
      {Array.from({ length: 6 }).map((_, i) => (
        <td key={i} className="py-3.5 px-4">
          <div className="h-3 bg-neutral-100 dark:bg-neutral-800 rounded" style={{ width: `${50 + (i % 3) * 20}%` }} />
        </td>
      ))}
    </tr>
  )
}

export function SkeletonTable({ rows = 5 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => <SkeletonRow key={i} />)}
    </>
  )
}

export function PropertyCardSkeleton() {
  return (
    <div className="bg-white dark:bg-neutral-900 rounded-2xl overflow-hidden shadow-sm border border-neutral-100 dark:border-neutral-800 flex flex-col">
      {/* Image Skeleton */}
      <div className="relative h-52 bg-neutral-200 dark:bg-neutral-800 animate-pulse">
        {/* Badge Skeletons */}
        <div className="absolute top-3 left-3 flex gap-1.5">
          <div className="h-6 w-16 bg-white/70 dark:bg-neutral-700/70 rounded-lg backdrop-blur-xs" />
          <div className="h-6 w-14 bg-white/70 dark:bg-neutral-700/70 rounded-lg backdrop-blur-xs" />
        </div>
        {/* Favorite Button Skeleton */}
        <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/80 dark:bg-neutral-700/80 backdrop-blur-xs" />
      </div>

      {/* Card Content Skeleton */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          {/* Title */}
          <div className="h-5 bg-neutral-200 dark:bg-neutral-800 rounded-md w-4/5 animate-pulse mb-2" />
          
          {/* Location */}
          <div className="flex items-center gap-1.5 mb-3">
            <div className="w-3.5 h-3.5 bg-neutral-200 dark:bg-neutral-800 rounded-full shrink-0 animate-pulse" />
            <div className="h-3.5 bg-neutral-100 dark:bg-neutral-800/80 rounded w-1/2 animate-pulse" />
          </div>

          {/* Features / Specs */}
          <div className="flex items-center gap-4 mb-3">
            <div className="flex items-center gap-1.5">
              <div className="w-3.5 h-3.5 bg-neutral-200 dark:bg-neutral-800 rounded animate-pulse" />
              <div className="h-3.5 w-14 bg-neutral-100 dark:bg-neutral-800/80 rounded animate-pulse" />
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3.5 h-3.5 bg-neutral-200 dark:bg-neutral-800 rounded animate-pulse" />
              <div className="h-3.5 w-16 bg-neutral-100 dark:bg-neutral-800/80 rounded animate-pulse" />
            </div>
          </div>
        </div>

        {/* Footer: Price & Avatar */}
        <div className="flex items-center justify-between pt-2 border-t border-neutral-50 dark:border-neutral-800/60">
          <div className="h-6 w-24 bg-neutral-200 dark:bg-neutral-800 rounded-lg animate-pulse" />
          <div className="flex items-center gap-2">
            <div className="h-4 w-12 bg-neutral-100 dark:bg-neutral-800/80 rounded animate-pulse" />
            <div className="w-7 h-7 bg-neutral-200 dark:bg-neutral-800 rounded-full animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  )
}

export function PropertyGridSkeleton({ count = 6, className = "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6" }) {
  return (
    <div className={className}>
      {Array.from({ length: count }).map((_, i) => (
        <PropertyCardSkeleton key={i} />
      ))}
    </div>
  )
}

export function PropertyDetailSkeleton() {
  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 pb-16 animate-pulse">
      {/* Breadcrumb skeleton */}
      <div className="bg-white dark:bg-neutral-900 border-b border-neutral-100 dark:border-neutral-800 py-3.5">
        <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 flex items-center gap-2">
          <div className="h-4 w-16 bg-neutral-200 dark:bg-neutral-800 rounded" />
          <div className="h-4 w-4 bg-neutral-100 dark:bg-neutral-800 rounded" />
          <div className="h-4 w-48 bg-neutral-200 dark:bg-neutral-800 rounded" />
        </div>
      </div>

      <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* Main Content Skeleton */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white dark:bg-neutral-900 rounded-2xl overflow-hidden border border-neutral-100 dark:border-neutral-800">
              <div className="h-72 sm:h-96 bg-neutral-200 dark:bg-neutral-800" />
            </div>
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-6 space-y-4">
              <div className="flex justify-between items-start">
                <div className="space-y-2 flex-1">
                  <div className="h-7 bg-neutral-200 dark:bg-neutral-800 rounded-lg w-3/4" />
                  <div className="h-4 bg-neutral-100 dark:bg-neutral-800 rounded w-1/3" />
                </div>
                <div className="h-8 bg-neutral-200 dark:bg-neutral-800 rounded-lg w-28" />
              </div>
              <div className="flex gap-3 pt-2">
                <div className="h-9 w-24 bg-neutral-100 dark:bg-neutral-800 rounded-xl" />
                <div className="h-9 w-24 bg-neutral-100 dark:bg-neutral-800 rounded-xl" />
                <div className="h-9 w-24 bg-neutral-100 dark:bg-neutral-800 rounded-xl" />
              </div>
              <div className="space-y-2 pt-4 border-t border-neutral-100 dark:border-neutral-800">
                <div className="h-4 bg-neutral-200 dark:bg-neutral-800 rounded w-1/4" />
                <div className="h-3.5 bg-neutral-100 dark:bg-neutral-800 rounded w-full" />
                <div className="h-3.5 bg-neutral-100 dark:bg-neutral-800 rounded w-5/6" />
                <div className="h-3.5 bg-neutral-100 dark:bg-neutral-800 rounded w-4/6" />
              </div>
            </div>
          </div>

          {/* Sidebar Skeleton */}
          <div className="space-y-4">
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-5 space-y-4">
              <div className="h-4 bg-neutral-100 dark:bg-neutral-800 rounded w-1/3" />
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-neutral-200 dark:bg-neutral-800 rounded-full shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-neutral-200 dark:bg-neutral-800 rounded w-1/2" />
                  <div className="h-3 bg-neutral-100 dark:bg-neutral-800 rounded w-1/3" />
                </div>
              </div>
              <div className="h-16 bg-neutral-50 dark:bg-neutral-850 rounded-xl" />
              <div className="grid grid-cols-2 gap-2">
                <div className="h-10 bg-neutral-100 dark:bg-neutral-800 rounded-xl" />
                <div className="h-10 bg-neutral-100 dark:bg-neutral-800 rounded-xl" />
                <div className="h-10 bg-neutral-100 dark:bg-neutral-800 rounded-xl" />
                <div className="h-10 bg-neutral-100 dark:bg-neutral-800 rounded-xl" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
