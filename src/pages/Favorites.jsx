import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Heart } from 'lucide-react'
import { favoritesApi } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import PropertyCard from '../components/PropertyCard'
import { PropertyGridSkeleton } from '../components/ui/Skeleton'
import { PropertyGridError } from '../components/ui/ErrorState'
import ErrorBoundary from '../components/ui/ErrorBoundary'

export default function Favorites() {
  const { user } = useAuth()
  const { info, error: toastError } = useToast()
  const navigate = useNavigate()
  const [favorites, setFavorites] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)

  useEffect(() => {
    if (user) fetchFavorites()
  }, [user])

  const fetchFavorites = async () => {
    setLoading(true)
    setFetchError(null)
    try {
      const data = await favoritesApi.list(user?.id)
      setFavorites(data ?? [])
    } catch (err) {
      setFetchError(err.message || 'Unable to load saved favorites')
      toastError(err.message || 'Failed to fetch favorites')
    }
    setLoading(false)
  }

  const removeFavorite = async (propertyId) => {
    try {
      await favoritesApi.toggle(user?.id, propertyId)
      setFavorites(f => f.filter(fav => (fav.id !== propertyId && fav.property_id !== propertyId)))
      info('Removed from your favorites')
    } catch (err) {
      toastError(err.message || 'Failed to remove from favorites')
    }
  }

  if (!user) { navigate('/login'); return null }

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 transition-colors">
      <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-10">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 bg-rose-100 dark:bg-rose-950/60 rounded-xl flex items-center justify-center border border-transparent dark:border-rose-900/40">
            <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">My Favorites</h1>
            <p className="text-neutral-500 dark:text-neutral-400 text-sm">{favorites.length} saved properties</p>
          </div>
        </div>

        <ErrorBoundary
          fallback={({ error, resetErrorBoundary }) => (
            <PropertyGridError
              title="Unable to display saved properties"
              error={error?.message || 'A visual error occurred in your favorites list.'}
              onRetry={resetErrorBoundary}
            />
          )}
        >
          {loading ? (
            <PropertyGridSkeleton count={4} />
          ) : fetchError ? (
            <PropertyGridError
              title="Failed to load favorites"
              error={fetchError}
              onRetry={fetchFavorites}
            />
          ) : favorites.length === 0 ? (
            <div className="text-center py-24">
              <Heart className="w-16 h-16 text-neutral-200 dark:text-neutral-800 mx-auto mb-4" />
              <p className="text-xl font-semibold text-neutral-700 dark:text-neutral-300 mb-2">No saved properties</p>
              <p className="text-neutral-400 dark:text-neutral-500 mb-6">Start exploring and save properties you like</p>
              <button
                onClick={() => navigate('/explore')}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-3 rounded-xl transition shadow-md shadow-blue-500/20"
              >
                Explore Properties
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6">
              {favorites.map(prop => (
                <PropertyCard
                  key={prop.id}
                  property={prop}
                  isFavorited={true}
                  onToggleFavorite={removeFavorite}
                />
              ))}
            </div>
          )}
        </ErrorBoundary>
      </div>
    </div>
  )
}

