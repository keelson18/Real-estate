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
import {
  GHANA_REGIONS,
  PROPERTY_TYPES,
  PROPERTY_TYPE_LABELS,
  TRANSACTION_TYPES,
  TRANSACTION_TYPE_LABELS,
} from '../lib/constants'
import { Box, Button, Chip, Container, IconButton, Paper, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'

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
    region: searchParams.get('region') ?? '',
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
      region: filters.region || undefined,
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

      // 2. Use the API as a second Supabase-backed access path.
      const data = await propertiesApi.list({
        status: 'available',
        q: queryParams.q,
        transaction: queryParams.transactionType,
        type: queryParams.propertyType,
        city: queryParams.city,
        region: queryParams.region,
        minPrice: queryParams.minPrice,
        maxPrice: queryParams.maxPrice,
        sortBy: queryParams.sortBy,
      })
      setProperties(data || [])
    } catch (err) {
      console.error('Fetch error:', err)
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
      region: '',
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
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', color: 'text.primary', transition: 'background-color .2s' }}>
      {/* Header Bar */}
      <Paper square elevation={0} sx={{ borderBottom: 1, borderColor: 'divider', py: 3, bgcolor: 'background.paper' }}>
        <Container maxWidth="xl">
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div>
              <div className="flex items-center gap-2.5">
                <Typography component="h1" variant="h4" fontWeight={800} sx={{ fontSize: { xs: '1.5rem', sm: '2rem' } }}>
                  {pageTitle}
                </Typography>
              </div>
              <Typography variant="body2" color="text.secondary" sx={{ mt: .5 }}>
                Browse verified real estate listings with transparent pricing and direct owner contacts
              </Typography>
            </div>

            {/* View Mode Toggle */}
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <ToggleButtonGroup size="small" exclusive value={viewMode} onChange={(_, value) => value && setViewMode(value)} aria-label="View mode">
                <ToggleButton value="grid" aria-label="Grid View"><LayoutGrid size={17} /></ToggleButton>
                <ToggleButton value="list" aria-label="List View"><List size={17} /></ToggleButton>
              </ToggleButtonGroup>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row gap-3">
            <TextField
                fullWidth
                size="small"
                type="text"
                value={filters.q}
                onChange={e => updateFilter('q', e.target.value)}
                placeholder="Search by title, neighborhood, or city..."
                InputProps={{ startAdornment: <Search size={17} style={{ marginRight: 10, color: 'var(--mui-palette-text-secondary)' }} /> }}
              />

            <Button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              variant={showFilters || activeCount > 0 ? 'contained' : 'outlined'}
              startIcon={<SlidersHorizontal size={17} />}
              sx={{ minWidth: 130 }}
            >
              Filters
              {activeCount > 0 && (
                <Chip size="small" label={activeCount} sx={{ ml: 1, height: 22, bgcolor: 'rgba(255,255,255,.2)', color: 'inherit' }} />
              )}
            </Button>
          </div>

          {/* Expanded Filters Panel */}
          {showFilters && (
            <Paper variant="outlined" sx={{ mt: 2, p: 2, bgcolor: 'action.hover', borderRadius: 3, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)', lg: 'repeat(6, 1fr)' }, gap: 2 }}>
              <div>
                <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: 'block', mb: .5 }}>
                  Transaction
                </Typography>
                <TextField select fullWidth size="small" SelectProps={{ native: true }}
                  value={filters.transactionType}
                  onChange={e => updateFilter('transactionType', e.target.value)}
                >
                  <option value="">All Transactions</option>
                  {TRANSACTION_TYPES.map((type) => (
                    <option key={type} value={type}>{TRANSACTION_TYPE_LABELS[type]}</option>
                  ))}
                </TextField>
              </div>

              <div>
                <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: 'block', mb: .5 }}>
                  Property Type
                </Typography>
                <TextField select fullWidth size="small" SelectProps={{ native: true }}
                  value={filters.propertyType}
                  onChange={e => updateFilter('propertyType', e.target.value)}
                >
                  <option value="">All Types</option>
                  {PROPERTY_TYPES.map((type) => (
                    <option key={type} value={type}>{PROPERTY_TYPE_LABELS[type]}</option>
                  ))}
                </TextField>
              </div>

              <div>
                <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: 'block', mb: .5 }}>
                  City
                </Typography>
                <TextField fullWidth size="small"
                  type="text"
                  value={filters.city}
                  onChange={e => updateFilter('city', e.target.value)}
                  placeholder="e.g. Accra"
                />
              </div>

              <div>
                <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: 'block', mb: .5 }}>
                  Region
                </Typography>
                <TextField select fullWidth size="small" SelectProps={{ native: true }}
                  value={filters.region}
                  onChange={e => updateFilter('region', e.target.value)}
                >
                  <option value="">All Regions</option>
                  {GHANA_REGIONS.map((region) => (
                    <option key={region.code} value={region.name}>{region.name}</option>
                  ))}
                </TextField>
              </div>

              <div>
                <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: 'block', mb: .5 }}>
                  Min Price (GH₵)
                </Typography>
                <TextField fullWidth size="small"
                  type="number"
                  value={filters.minPrice}
                  onChange={e => updateFilter('minPrice', e.target.value)}
                  placeholder="0"
                />
              </div>

              <div>
                <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: 'block', mb: .5 }}>
                  Max Price (GH₵)
                </Typography>
                <TextField fullWidth size="small"
                  type="number"
                  value={filters.maxPrice}
                  onChange={e => updateFilter('maxPrice', e.target.value)}
                  placeholder="Any"
                />
              </div>

              <div>
                <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: 'block', mb: .5 }}>
                  Sort Order
                </Typography>
                <TextField select fullWidth size="small" SelectProps={{ native: true }}
                  value={filters.sortBy}
                  onChange={e => updateFilter('sortBy', e.target.value)}
                >
                  <option value="newest">Newest First</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </TextField>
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
            </Paper>
          )}

        </Container>
      </Paper>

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
    </Box>
  )
}
