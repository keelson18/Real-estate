import { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { 
  Search, 
  SlidersHorizontal, 
  X, 
  RefreshCw, 
  LayoutGrid, 
  List, 
  Database,
  Building2,
  MapPin,
  ArrowUpDown
} from 'lucide-react'
import { propertiesApi, favoritesApi } from '../services/api'
import { fetchPropertiesFromDb, checkSupabaseHealth } from '../lib/supabaseClient'
import PropertyCard from '../components/PropertyCard'
import { PropertyGridSkeleton } from '../components/ui/Skeleton'
import { PropertyGridError } from '../components/ui/ErrorState'
import ErrorBoundary from '../components/ui/ErrorBoundary'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'

export default function Explore({ defaultTransaction }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { success, info, error: toastError } = useToast()
  
  const [properties, setProperties] = useState([])
  const [favorites, setFavorites] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)
  const [showFilters, setShowFilters] = useState(false)
  const [viewMode, setViewMode] = useState('grid') // 'grid' | 'list'
  const [dbStatus, setDbStatus] = useState({ checked: false, connected: true })

  const [filters, setFilters] = useState({
    q: searchParams.get('q') ?? '',
    transactionType: defaultTransaction ?? searchParams.get('transaction') ?? '',
    propertyType: searchParams.get('type') ?? '',
    city: searchParams.get('city') ?? '',
    minPrice: searchParams.get('minPrice') ?? '',
    maxPrice: searchParams.get('maxPrice') ?? '',
    sortBy: searchParams.get('sortBy') ?? 'newest',
  })

  // Sync URL search params when defaultTransaction changes
  useEffect(() => {
    if (defaultTransaction) {
      setFilters(prev => ({ ...prev, transactionType: defaultTransaction }))
    }
  }, [defaultTransaction])

  // Check Supabase connection health
  useEffect(() => {
    checkSupabaseHealth().then(res => {
      setDbStatus({ checked: true, connected: res.connected, latency: res.latencyMs })
    })
  }, [])

  // Primary data retrieval: Direct Supabase database with seamless API fallback
  const fetchProperties = useCallback(async () => {
    setLoading(true)
    setFetchError(null)

    const queryParams = {
      status: 'available',
      q: filters.q || undefined,
      transactionType: filters.transactionType || undefined,
      propertyType: filters.propertyType || undefined,
      city: filters.city || undefined,
      minPrice: filters.minPrice ? parseFloat(filters.minPrice) : undefined,
      maxPrice: filters.maxPrice ? parseFloat(filters.maxPrice) : undefined,
      sortBy: filters.sortBy || undefined,
    }

    try {
      // 1. Direct Supabase query
      const dbResult = await fetchPropertiesFromDb(queryParams)
      if (!dbResult.error && Array.isArray(dbResult.data) && dbResult.data.length > 0) {
        setProperties(dbResult.data)
        setLoading(false)
        return
      }

      // 2. Resilient API service fallback
      const data = await propertiesApi.list({
        status: 'available',
        q: queryParams.q,
        transaction: queryParams.transactionType,
        type: queryParams.propertyType,
        city: queryParams.city,
        minPrice: queryParams.minPrice,
        maxPrice: queryParams.maxPrice,
        sortBy: queryParams.sortBy,
      })
      setProperties(data || [])
    } catch (err) {
      console.error('[Explore] Fetch error:', err)
      setFetchError(err.message || 'Unable to retrieve listings from server')
      toastError(err.message || 'Failed to fetch properties')
    } finally {
      setLoading(false)
    }
  }, [filters, toastError])

  useEffect(() => { 
    fetchProperties() 
  }, [fetchProperties])

  // Load user favorites
  useEffect(() => {
    if (user?.id) {
      favoritesApi.list(user.id).then((data) => {
        setFavorites(new Set(data?.map(f => f.id || f.property_id) ?? []))
      }).catch(() => {})
    }
  }, [user])

  const toggleFavorite = async (propertyId) => {
    if (!user) {
      toastError('Please log in to save properties to your favorites')
      navigate('/login')
      return
    }
    try {
      const res = await favoritesApi.toggle(user.id, propertyId)
      if (res.isFavorited) {
        setFavorites(f => new Set([...f, propertyId]))
        success('Saved to your favorites!')
      } else {
        setFavorites(f => { const s = new Set(f); s.delete(propertyId); return s })
        info('Removed from favorites')
      }
    } catch (err) {
      toastError(err.message || 'Failed to update favorites')
    }
  }

  const updateFilter = (key, value) => {
    setFilters(f => ({ ...f, [key]: value }))
  }

  const clearFilters = () => {
    setFilters({ 
      q: '', 
      transactionType: defaultTransaction ?? '', 
      propertyType: '', 
      city: '',
      minPrice: '', 
      maxPrice: '', 
      sortBy: 'newest' 
    })
  }

  const activeCount = Object.entries(filters).filter(([k, v]) => v && k !== 'transactionType' && k !== 'sortBy').length

  const pageTitle = defaultTransaction === 'sale'
    ? 'Properties for Sale'
    : defaultTransaction === 'rent'
    ? 'Properties for Rent'
    : 'Explore Properties'

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 transition-colors">
      {/* Header Bar */}
      <div className="bg-white dark:bg-neutral-900 border-b border-neutral-200/80 dark:border-neutral-800 py-6 transition-colors shadow-xs">
        <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-white tracking-tight">
                  {pageTitle}
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
                  <Database className="w-3 h-3 text-blue-500" />
                  Supabase Backend
                </span>
              </div>
              <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                Browse verified real estate listings with transparent pricing and direct owner contacts
              </p>
            </div>

            {/* View Mode Toggle */}
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <div className="flex items-center bg-neutral-100 dark:bg-neutral-800 p-1 rounded-xl border border-neutral-200 dark:border-neutral-700">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded-lg text-xs font-medium transition ${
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
                  className={`p-2 rounded-lg text-xs font-medium transition ${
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
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 dark:text-neutral-500" />
              <input
                type="text"
                value={filters.q}
                onChange={e => updateFilter('q', e.target.value)}
                placeholder="Search by title, neighborhood, or city..."
                className="w-full pl-10 pr-4 py-2.5 bg-neutral-50 dark:bg-neutral-800/90 text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition text-sm"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center justify-center gap-2 px-4 py-2.5 border rounded-xl text-sm font-medium transition ${
                showFilters || activeCount > 0
                  ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                  : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 bg-white dark:bg-neutral-900'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Filters</span>
              {activeCount > 0 && (
                <span className="bg-blue-600 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center font-bold">
                  {activeCount}
                </span>
              )}
            </button>
          </div>

          {/* Expanded Filters Panel */}
          {showFilters && (
            <div className="mt-4 p-4 bg-neutral-50 dark:bg-neutral-800/60 rounded-2xl border border-neutral-200 dark:border-neutral-700 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4 animate-in fade-in duration-200">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                  Transaction
                </label>
                <select
                  value={filters.transactionType}
                  onChange={e => updateFilter('transactionType', e.target.value)}
                  className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
                >
                  <option value="">All Transactions</option>
                  <option value="sale">For Sale</option>
                  <option value="rent">For Rent</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                  Property Type
                </label>
                <select
                  value={filters.propertyType}
                  onChange={e => updateFilter('propertyType', e.target.value)}
                  className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
                >
                  <option value="">All Types</option>
                  <option value="house">House</option>
                  <option value="apartment">Apartment</option>
                  <option value="land">Land</option>
                  <option value="shop">Shop / Retail</option>
                  <option value="office">Office Space</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                  City
                </label>
                <input
                  type="text"
                  value={filters.city}
                  onChange={e => updateFilter('city', e.target.value)}
                  placeholder="e.g. Austin"
                  className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                  Min Price ($)
                </label>
                <input
                  type="number"
                  value={filters.minPrice}
                  onChange={e => updateFilter('minPrice', e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                  Max Price ($)
                </label>
                <input
                  type="number"
                  value={filters.maxPrice}
                  onChange={e => updateFilter('maxPrice', e.target.value)}
                  placeholder="Any"
                  className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                  Sort Order
                </label>
                <select
                  value={filters.sortBy}
                  onChange={e => updateFilter('sortBy', e.target.value)}
                  className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
                >
                  <option value="newest">Newest First</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>

              {activeCount > 0 && (
                <div className="col-span-full pt-2 flex justify-end border-t border-neutral-200 dark:border-neutral-700">
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline transition"
                  >
                    <X className="w-3.5 h-3.5" /> Clear active filters ({activeCount})
                  </button>
                </div>
              )}
            </div>
          )}

        </div>
      </div>

      {/* Main Results Grid Container */}
      <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-8">
        
        {/* Results Counter & Active Summary */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-neutral-900 dark:text-white">
              {properties.length} {properties.length === 1 ? 'Property Found' : 'Properties Found'}
            </span>
            {filters.city && (
              <span className="text-xs text-neutral-500 dark:text-neutral-400">
                in <strong className="text-neutral-800 dark:text-neutral-200">{filters.city}</strong>
              </span>
            )}
          </div>
          
          <button
            type="button"
            onClick={fetchProperties}
            className="text-xs text-neutral-500 dark:text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-1 transition"
            title="Refresh listings"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        {/* Error Boundary Protected Grid */}
        <ErrorBoundary
          fallback={({ error: err, resetErrorBoundary }) => (
            <PropertyGridError
              title="Unable to render properties"
              error={err?.message || 'A visual error occurred in the property list.'}
              onRetry={resetErrorBoundary}
            />
          )}
        >
          {loading ? (
            <PropertyGridSkeleton 
              count={8} 
              className={viewMode === 'list' ? 'flex flex-col gap-4' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6'} 
            />
          ) : fetchError ? (
            <PropertyGridError
              title="Failed to load properties"
              error={fetchError}
              onRetry={fetchProperties}
            />
          ) : properties.length === 0 ? (
            <div className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200/80 dark:border-neutral-800 p-12 sm:p-20 text-center my-6 shadow-xs">
              <div className="w-16 h-16 bg-blue-50 dark:bg-blue-950/50 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-blue-100 dark:border-blue-900/40">
                <Building2 className="w-8 h-8 text-blue-500" />
              </div>
              <h3 className="text-xl font-bold text-neutral-900 dark:text-white mb-2">
                No matching properties found
              </h3>
              <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-md mx-auto mb-6">
                Try widening your price range, searching a different city, or clearing some of your search filters.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition shadow-lg shadow-blue-500/20 text-xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Clear All Filters
              </button>
            </div>
          ) : (
            <div 
              className={
                viewMode === 'list' 
                  ? 'flex flex-col gap-4' 
                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6'
              }
            >
              {properties.map(property => (
                <PropertyCard
                  key={property.id}
                  property={property}
                  layout={viewMode}
                  isFavorited={favorites.has(property.id)}
                  onToggleFavorite={toggleFavorite}
                  showQuickAction={true}
                />
              ))}
            </div>
          )}
        </ErrorBoundary>

      </div>
    </div>
  )
}
