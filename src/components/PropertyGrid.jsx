import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { 
  LayoutGrid, 
  List, 
  ArrowUpDown, 
  SlidersHorizontal, 
  Search, 
  Building2, 
  RefreshCw, 
  CheckCircle2, 
  XCircle,
  Database,
  Wifi,
  Sparkles,
  MapPin
} from 'lucide-react'
import PropertyCard from './PropertyCard'
import { PropertyGridSkeleton } from './ui/Skeleton'
import { PropertyGridError } from './ui/ErrorState'
import ErrorBoundary from './ui/ErrorBoundary'
import { fetchPropertiesFromDb, checkSupabaseHealth } from '../lib/supabaseClient'
import { propertiesApi, favoritesApi } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'

/**
 * Responsive Property Grid Component
 * 
 * Fetches and displays property listings from the Supabase backend in a responsive,
 * adaptive multi-column grid layout with images, prices, location, and specification details.
 * 
 * @param {Object} props
 * @param {Object} [props.filters] - Initial filtering parameters (transaction, type, q, minPrice, maxPrice, city, status)
 * @param {number} [props.limit] - Max count of properties to display
 * @param {boolean} [props.showControls] - Whether to render interactive view switcher, search bar, and sorting bar
 * @param {boolean} [props.showDbBadge] - Shows live Supabase database sync badge
 * @param {string} [props.gridCols] - Tailwind responsive grid columns (default: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4")
 * @param {string} [props.title] - Optional section title
 * @param {string} [props.subtitle] - Optional section subtitle
 * @param {Array} [props.initialProperties] - Optional pre-loaded properties array
 * @param {Function} [props.onPropertyClick] - Optional property click callback
 */
export default function PropertyGrid({
  filters: initialFilters = {},
  limit,
  showControls = false,
  showDbBadge = false,
  gridCols = "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
  title,
  subtitle,
  initialProperties = null,
  emptyTitle = "No properties found",
  emptyMessage = "We couldn't find any properties matching your current criteria.",
}) {
  const [properties, setProperties] = useState(initialProperties || [])
  const [loading, setLoading] = useState(!initialProperties)
  const [error, setError] = useState(null)
  const [favorites, setFavorites] = useState(new Set())
  const [viewMode, setViewMode] = useState('grid') // 'grid' | 'list'
  const [dbStatus, setDbStatus] = useState({ checked: false, connected: true })
  
  // Local active filters
  const [activeFilters, setActiveFilters] = useState({
    status: initialFilters.status || 'available',
    transactionType: initialFilters.transactionType || initialFilters.transaction || '',
    propertyType: initialFilters.propertyType || initialFilters.type || '',
    q: initialFilters.q || '',
    city: initialFilters.city || '',
    minPrice: initialFilters.minPrice || '',
    maxPrice: initialFilters.maxPrice || '',
    sortBy: initialFilters.sortBy || 'newest',
    ownerId: initialFilters.ownerId || undefined,
  })

  const { user } = useAuth()
  const { success, info, error: toastError } = useToast()
  const navigate = useNavigate()

  // Sync initial filters when props change
  useEffect(() => {
    setActiveFilters(prev => ({
      ...prev,
      ...initialFilters,
      transactionType: initialFilters.transactionType || initialFilters.transaction || prev.transactionType,
      propertyType: initialFilters.propertyType || initialFilters.type || prev.propertyType,
    }))
  }, [initialFilters])

  // Load User Favorites
  useEffect(() => {
    if (user?.id) {
      favoritesApi.list(user.id)
        .then((favList) => {
          setFavorites(new Set(favList?.map(f => f.id || f.property_id) ?? []))
        })
        .catch(() => {})
    }
  }, [user])

  // Verify Supabase Health once
  useEffect(() => {
    if (showDbBadge) {
      checkSupabaseHealth().then(res => {
        setDbStatus({ checked: true, connected: res.connected, latency: res.latencyMs })
      })
    }
  }, [showDbBadge])

  // Primary Data Fetcher: Queries Supabase directly with fallback to API layer
  const loadProperties = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      // 1. First attempt direct Supabase database query
      const dbResult = await fetchPropertiesFromDb({
        ...activeFilters,
        limit,
      })

      if (!dbResult.error && Array.isArray(dbResult.data) && dbResult.data.length > 0) {
        setProperties(dbResult.data)
        setLoading(false)
        return
      }

      // 2. Seamless resilient fallback to Express API Tier (which connects to Supabase or DataStore)
      const apiResult = await propertiesApi.list({
        status: activeFilters.status || 'available',
        transaction: activeFilters.transactionType || undefined,
        type: activeFilters.propertyType || undefined,
        q: activeFilters.q || undefined,
        city: activeFilters.city || undefined,
        minPrice: activeFilters.minPrice ? Number(activeFilters.minPrice) : undefined,
        maxPrice: activeFilters.maxPrice ? Number(activeFilters.maxPrice) : undefined,
        sortBy: activeFilters.sortBy || undefined,
        ownerId: activeFilters.ownerId || undefined,
      })

      const finalData = limit ? apiResult?.slice(0, limit) : apiResult
      setProperties(finalData || [])
    } catch (err) {
      console.error('[PropertyGrid] Failed to fetch property listings:', err)
      setError(err.message || 'Unable to retrieve property data from backend database.')
      toastError(err.message || 'Error loading properties')
    } finally {
      setLoading(false)
    }
  }, [activeFilters, limit, toastError])

  // Fetch on filter or dependency update
  useEffect(() => {
    if (!initialProperties) {
      loadProperties()
    }
  }, [loadProperties, initialProperties])

  // Toggle favorite property handler
  const handleToggleFavorite = async (propertyId) => {
    if (!user) {
      toastError('Please log in to save properties to your favorites')
      navigate('/login')
      return
    }

    try {
      const res = await favoritesApi.toggle(user.id, propertyId)
      if (res.isFavorited) {
        setFavorites(f => new Set([...f, propertyId]))
        success('Saved to your favorites')
      } else {
        setFavorites(f => {
          const updated = new Set(f)
          updated.delete(propertyId)
          return updated
        })
        info('Removed from favorites')
      }
    } catch (err) {
      toastError(err.message || 'Failed to update favorites')
    }
  }

  const updateFilter = (key, val) => {
    setActiveFilters(prev => ({ ...prev, [key]: val }))
  }

  const handleResetFilters = () => {
    setActiveFilters({
      status: 'available',
      transactionType: '',
      propertyType: '',
      q: '',
      city: '',
      minPrice: '',
      maxPrice: '',
      sortBy: 'newest',
      ownerId: initialFilters.ownerId || undefined,
    })
  }

  const activeFilterCount = Object.entries(activeFilters).filter(
    ([k, v]) => v && !['status', 'sortBy', 'ownerId'].includes(k)
  ).length

  return (
    <div className="w-full space-y-6">
      
      {/* Optional Title and Header Controls */}
      {(title || showControls || showDbBadge) && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              {title && (
                <div className="flex items-center gap-2.5">
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-white tracking-tight">
                    {title}
                  </h2>
                  {showDbBadge && (
                    <span 
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                      title="Connected to Supabase PostgreSQL database"
                    >
                      <Database className="w-3 h-3 text-blue-500" />
                      Supabase DB
                    </span>
                  )}
                </div>
              )}
              {subtitle && (
                <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                  {subtitle}
                </p>
              )}
            </div>

            {/* View Switcher & Result Counter */}
            <div className="flex items-center gap-3 self-start sm:self-auto">
              {!loading && (
                <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 px-3 py-1.5 rounded-xl">
                  {properties.length} {properties.length === 1 ? 'property' : 'properties'}
                </span>
              )}

              {showControls && (
                <div className="flex items-center bg-neutral-100 dark:bg-neutral-800/80 p-1 rounded-xl border border-neutral-200 dark:border-neutral-700/60">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`p-1.5 rounded-lg text-xs font-medium transition ${
                      viewMode === 'grid'
                        ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-xs'
                        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                    title="Grid View"
                    aria-label="Grid View"
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`p-1.5 rounded-lg text-xs font-medium transition ${
                      viewMode === 'list'
                        ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-xs'
                        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                    title="List View"
                    aria-label="List View"
                  >
                    <List className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Interactive Filter Toolbar if showControls is true */}
          {showControls && (
            <div className="bg-white dark:bg-neutral-900 rounded-2xl p-3 sm:p-4 border border-neutral-200/80 dark:border-neutral-800 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between">
              {/* Quick Search */}
              <div className="w-full md:w-72 relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                <input
                  type="text"
                  value={activeFilters.q}
                  onChange={e => updateFilter('q', e.target.value)}
                  placeholder="Filter by city, area, title..."
                  className="w-full pl-10 pr-4 py-2 bg-neutral-50 dark:bg-neutral-800/80 text-neutral-900 dark:text-white placeholder-neutral-400 text-xs sm:text-sm border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                />
              </div>

              {/* Quick Transaction Chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
                {[
                  { label: 'All', val: '' },
                  { label: 'For Sale', val: 'sale' },
                  { label: 'For Rent', val: 'rent' },
                ].map(opt => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => updateFilter('transactionType', opt.val)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                      activeFilters.transactionType === opt.val
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}

                {/* Sort Dropdown */}
                <div className="relative ml-2">
                  <select
                    value={activeFilters.sortBy}
                    onChange={e => updateFilter('sortBy', e.target.value)}
                    className="pl-3 pr-8 py-1.5 rounded-xl text-xs font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none cursor-pointer"
                  >
                    <option value="newest">Newest First</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                  </select>
                  <ArrowUpDown className="w-3 h-3 text-neutral-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {/* Reset Filters */}
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition whitespace-nowrap"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Grid / List Main Body with Error Boundary */}
      <ErrorBoundary
        fallback={({ error: err, resetErrorBoundary }) => (
          <PropertyGridError
            title="Display Error in Property Grid"
            error={err?.message || 'A visual error occurred while rendering the property grid.'}
            onRetry={resetErrorBoundary}
          />
        )}
      >
        {loading ? (
          <PropertyGridSkeleton 
            count={limit || 8} 
            className={viewMode === 'list' ? 'flex flex-col gap-4' : `grid ${gridCols} gap-6`} 
          />
        ) : error ? (
          <PropertyGridError
            title="Failed to Retrieve Properties"
            error={error}
            onRetry={loadProperties}
          />
        ) : properties.length === 0 ? (
          <div className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200/80 dark:border-neutral-800 p-10 sm:p-16 text-center my-4">
            <div className="w-16 h-16 bg-blue-50 dark:bg-blue-950/40 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-blue-100 dark:border-blue-900/40">
              <Building2 className="w-8 h-8 text-blue-500" />
            </div>
            <h3 className="text-xl font-bold text-neutral-900 dark:text-white mb-2">
              {emptyTitle}
            </h3>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-md mx-auto mb-6">
              {emptyMessage}
            </p>
            {activeFilterCount > 0 ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition shadow-md shadow-blue-500/20"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Clear All Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/explore')}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition shadow-md shadow-blue-500/20"
              >
                Explore All Properties
              </button>
            )}
          </div>
        ) : (
          <div 
            className={
              viewMode === 'list' 
                ? 'flex flex-col gap-4' 
                : `grid ${gridCols} gap-6`
            }
          >
            {properties.map(property => (
              <PropertyCard
                key={property.id}
                property={property}
                layout={viewMode}
                isFavorited={favorites.has(property.id)}
                onToggleFavorite={handleToggleFavorite}
                showQuickAction={true}
              />
            ))}
          </div>
        )}
      </ErrorBoundary>
    </div>
  )
}
