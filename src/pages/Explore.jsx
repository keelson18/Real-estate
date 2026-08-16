import { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { Search, SlidersHorizontal, X, RefreshCw } from 'lucide-react'
import { propertiesApi, favoritesApi } from '../services/api'
import PropertyCard from '../components/PropertyCard'
import { PropertyGridSkeleton } from '../components/ui/Skeleton'
import { PropertyGridError } from '../components/ui/ErrorState'
import ErrorBoundary from '../components/ui/ErrorBoundary'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'

export default function Explore({ defaultTransaction }) {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { success, info, error: toastError } = useToast()
  const [properties, setProperties] = useState([])
  const [favorites, setFavorites] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)
  const [showFilters, setShowFilters] = useState(false)
  const [filters, setFilters] = useState({
    q: searchParams.get('q') ?? '',
    transactionType: defaultTransaction ?? searchParams.get('transaction') ?? '',
    propertyType: searchParams.get('type') ?? '',
    minPrice: '',
    maxPrice: '',
    sortBy: 'newest',
  })

  const fetchProperties = useCallback(async () => {
    setLoading(true)
    setFetchError(null)
    try {
      const data = await propertiesApi.list({
        status: 'available',
        q: filters.q || undefined,
        transaction: filters.transactionType || undefined,
        type: filters.propertyType || undefined,
        minPrice: filters.minPrice ? parseFloat(filters.minPrice) : undefined,
        maxPrice: filters.maxPrice ? parseFloat(filters.maxPrice) : undefined,
        sortBy: filters.sortBy || undefined,
      })
      setProperties(data || [])
    } catch (err) {
      setFetchError(err.message || 'Unable to retrieve listings from server')
      toastError(err.message || 'Failed to fetch properties')
    }
    setLoading(false)
  }, [filters, toastError])

  useEffect(() => { fetchProperties() }, [fetchProperties])

  useEffect(() => {
    if (user) {
      favoritesApi.list(user.id).then((data) => {
        setFavorites(new Set(data?.map(f => f.id) ?? []))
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

  const updateFilter = (key, value) =>
    setFilters(f => ({ ...f, [key]: value }))

  const clearFilters = () =>
    setFilters({ q: '', transactionType: defaultTransaction ?? '', propertyType: '', minPrice: '', maxPrice: '', sortBy: 'newest' })

  const activeCount = Object.entries(filters).filter(([k, v]) => v && k !== 'transactionType' && k !== 'sortBy').length

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 transition-colors">
      <div className="bg-white dark:bg-neutral-900 border-b border-neutral-100 dark:border-neutral-800 py-6 transition-colors">
        <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white mb-4">
            {defaultTransaction === 'sale'
              ? 'Properties for Sale'
              : defaultTransaction === 'rent'
              ? 'Properties for Rent'
              : 'Explore Properties'}
          </h1>
          <div className="flex gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 dark:text-neutral-500" />
              <input
                type="text"
                value={filters.q}
                onChange={e => updateFilter('q', e.target.value)}
                placeholder="Search title, city, area..."
                className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-neutral-900/90 text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition text-sm"
              />
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-2 px-4 py-2.5 border rounded-xl text-sm font-medium transition ${
                showFilters || activeCount > 0
                  ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                  : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 bg-white dark:bg-neutral-900'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              Filters
              {activeCount > 0 && (
                <span className="bg-blue-600 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center font-bold">
                  {activeCount}
                </span>
              )}
            </button>
          </div>

          {showFilters && (
            <div className="mt-4 p-4 bg-neutral-50 dark:bg-neutral-850 rounded-xl border border-neutral-200 dark:border-neutral-700 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 animate-in fade-in duration-150">
              <div>
                <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">Transaction</label>
                <select
                  value={filters.transactionType}
                  onChange={e => updateFilter('transactionType', e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 min-h-[44px]"
                >
                  <option value="">All</option>
                  <option value="sale">For Sale</option>
                  <option value="rent">For Rent</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">Property Type</label>
                <select
                  value={filters.propertyType}
                  onChange={e => updateFilter('propertyType', e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 min-h-[44px]"
                >
                  <option value="">All Types</option>
                  <option value="house">House</option>
                  <option value="apartment">Apartment</option>
                  <option value="land">Land</option>
                  <option value="shop">Shop</option>
                  <option value="office">Office</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">Min Price ($)</label>
                <input
                  type="number"
                  value={filters.minPrice}
                  onChange={e => updateFilter('minPrice', e.target.value)}
                  placeholder="0"
                  className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">Max Price ($)</label>
                <input
                  type="number"
                  value={filters.maxPrice}
                  onChange={e => updateFilter('maxPrice', e.target.value)}
                  placeholder="Any"
                  className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">Sort By</label>
                <select
                  value={filters.sortBy}
                  onChange={e => updateFilter('sortBy', e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 min-h-[44px]"
                >
                  <option value="newest">Newest First</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>
              {activeCount > 0 && (
                <div className="col-span-full pt-1 flex justify-end">
                  <button
                    onClick={clearFilters}
                    className="flex items-center gap-1 text-sm font-medium text-neutral-500 dark:text-neutral-400 hover:text-red-500 dark:hover:text-red-400 transition py-1.5 px-2"
                  >
                    <X className="w-4 h-4" /> Clear all filters
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-8">
        <ErrorBoundary
          fallback={({ error, resetErrorBoundary }) => (
            <PropertyGridError
              title="Unable to display properties"
              error={error?.message || 'A visual error occurred in the property list.'}
              onRetry={resetErrorBoundary}
            />
          )}
        >
          {loading ? (
            <PropertyGridSkeleton count={8} />
          ) : fetchError ? (
            <PropertyGridError
              title="Failed to load properties"
              error={fetchError}
              onRetry={fetchProperties}
            />
          ) : properties.length === 0 ? (
            <div className="text-center py-24">
              <div className="text-5xl mb-4">🔍</div>
              <p className="text-xl font-semibold text-neutral-700 dark:text-neutral-200 mb-2">No properties found</p>
              <p className="text-neutral-400 dark:text-neutral-500">Try adjusting your filters</p>
            </div>
          ) : (
            <>
              <p className="text-sm text-neutral-500 dark:text-neutral-400 mb-6 font-medium">{properties.length} properties found</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6">
                {properties.map(p => (
                  <PropertyCard
                    key={p.id}
                    property={p}
                    isFavorited={favorites.has(p.id)}
                    onToggleFavorite={toggleFavorite}
                  />
                ))}
              </div>
            </>
          )}
        </ErrorBoundary>
      </div>
    </div>
  )
}
