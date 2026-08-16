import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Heart, MessageCircle, Calendar, CheckCircle, Clock, XCircle, Search, Home, Star } from 'lucide-react'
import { getImageUrl } from '../lib/supabase'
import { favoritesApi, viewingsApi } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import StatCard from '../components/ui/StatCard'
import { StatusBadge } from '../components/ui/Badge'
import EmptyState from '../components/ui/EmptyState'
import { SkeletonCard, PropertyGridSkeleton } from '../components/ui/Skeleton'
import PropertyCard from '../components/PropertyCard'
import ReviewModal from '../components/ReviewModal'
import ErrorBoundary from '../components/ui/ErrorBoundary'
import { formatDate } from '../lib/format'

export default function BuyerDashboard() {
  const { user, profile } = useAuth()
  const { info, error: toastError } = useToast()
  const navigate = useNavigate()
  const [tab, setTab] = useState('overview')
  const [favorites, setFavorites] = useState([])
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [reviewTarget, setReviewTarget] = useState(null)

  useEffect(() => {
    if (user) fetchAll()
  }, [user])

  const fetchAll = async () => {
    setLoading(true)
    try {
      const [favRes, reqRes] = await Promise.all([
        favoritesApi.list(user?.id).catch(() => []),
        viewingsApi.list({ userId: user?.id, role: 'buyer' }).catch(() => []),
      ])
      setFavorites(favRes ?? [])
      setRequests(reqRes ?? [])
    } catch (_) {}
    setLoading(false)
  }

  const removeFavorite = async (propertyId) => {
    try {
      await favoritesApi.toggle(user?.id, propertyId)
      setFavorites(f => f.filter(x => (x.id !== propertyId && x.property_id !== propertyId)))
      info('Removed from saved properties')
    } catch (err) {
      toastError(err.message || 'Failed to update favorites')
    }
  }

  const pending  = requests.filter(r => r.status === 'pending').length
  const accepted = requests.filter(r => r.status === 'accepted').length

  const TABS = [
    { id: 'overview',  label: 'Overview',         icon: Home },
    { id: 'favorites', label: 'Saved Properties',  icon: Heart,    count: favorites.length },
    { id: 'requests',  label: 'Viewing Requests',  icon: Calendar, count: pending },
  ]

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 pb-12 transition-colors">
      <div className="bg-white dark:bg-neutral-900 border-b border-neutral-100 dark:border-neutral-800 transition-colors">
        <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-5">
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">My Dashboard</h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">Welcome back, {profile?.name}</p>
          <div className="flex gap-0.5 mt-5 border-b border-neutral-100 dark:border-neutral-800 -mb-px overflow-x-auto">
            {TABS.map(({ id, label, icon: Icon, count }) => (
              <button key={id} onClick={() => setTab(id)}
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition whitespace-nowrap ${tab===id?'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400':'border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'}`}>
                <Icon className="w-4 h-4"/>{label}
                {count!=null && count>0 && (
                  <span className={`text-xs px-1.5 py-0.5 rounded-full ${tab===id?'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300':'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'}`}>{count}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-7">
        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">{Array.from({length:4}).map((_,i)=><SkeletonCard key={i}/>)}</div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <StatCard label="Saved Properties"  value={favorites.length}  icon={Heart}       iconBg="bg-rose-50"     iconColor="text-rose-500"/>
                <StatCard label="Viewing Requests"  value={requests.length}   icon={Calendar}    iconBg="bg-blue-50"    iconColor="text-blue-600"/>
                <StatCard label="Pending Response"  value={pending}           icon={Clock}       iconBg="bg-amber-50"  iconColor="text-amber-600"/>
                <StatCard label="Accepted Viewings" value={accepted}          icon={CheckCircle} iconBg="bg-emerald-50" iconColor="text-emerald-600"/>
              </div>
            )}

            {!loading && favorites.length > 0 && (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 transition-colors">
                <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100 dark:border-neutral-800">
                  <h2 className="font-semibold text-neutral-900 dark:text-white text-sm flex items-center gap-2">
                    <Heart className="w-4 h-4 text-rose-500"/>Recently Saved
                  </h2>
                  <button onClick={() => setTab('favorites')} className="text-xs text-blue-600 dark:text-blue-400 hover:underline">View all</button>
                </div>
                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {favorites.slice(0,3).map(fav =>
                    fav.properties ? (
                      <PropertyCard key={fav.id} property={fav.properties} isFavorited={true} onToggleFavorite={removeFavorite}/>
                    ) : null
                  )}
                </div>
              </div>
            )}

            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-5 transition-colors">
              <h2 className="font-semibold text-neutral-900 dark:text-white text-sm mb-4">Quick Actions</h2>
              <div className="flex flex-wrap gap-3">
                <button onClick={() => navigate('/explore')}
                  className="flex items-center gap-2 px-4 py-2.5 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/40 rounded-xl text-sm font-medium transition">
                  <Search className="w-4 h-4"/>Browse Properties
                </button>
                <button onClick={() => navigate('/messages')}
                  className="flex items-center gap-2 px-4 py-2.5 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 rounded-xl text-sm font-medium transition">
                  <MessageCircle className="w-4 h-4"/>Messages
                </button>
                <button onClick={() => setTab('requests')}
                  className="flex items-center gap-2 px-4 py-2.5 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 rounded-xl text-sm font-medium transition">
                  <Calendar className="w-4 h-4"/>My Viewings
                </button>
              </div>
            </div>
          </div>
        )}

        {/* FAVORITES */}
        {tab === 'favorites' && (
          <ErrorBoundary compact title="Unable to display saved properties">
            {loading ? (
              <PropertyGridSkeleton count={6} />
            ) : favorites.length === 0 ? (
              <EmptyState icon={Heart} title="No saved properties"
                description="Start exploring and save properties you're interested in."
                action={<Link to="/explore" className="mt-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 transition inline-block shadow-md shadow-blue-500/20">Explore Properties</Link>}/>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {favorites.map(fav =>
                  fav.properties ? (
                    <PropertyCard key={fav.id} property={fav.properties} isFavorited={true} onToggleFavorite={removeFavorite}/>
                  ) : null
                )}
              </div>
            )}
          </ErrorBoundary>
        )}

        {/* VIEWING REQUESTS */}
        {tab === 'requests' && (
          loading ? (
            <div className="space-y-3">{Array.from({length:4}).map((_,i)=><SkeletonCard key={i}/>)}</div>
          ) : requests.length === 0 ? (
            <EmptyState icon={Calendar} title="No viewing requests"
              description="Browse properties and request viewings to see them here."
              action={<Link to="/explore" className="mt-2 text-blue-600 dark:text-blue-400 hover:underline text-sm">Browse properties</Link>}/>
          ) : (
            <div className="space-y-3">
              {requests.map(req => {
                const seller = req.properties?.profiles
                return (
                  <div key={req.id} className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-4 flex items-center gap-4 flex-wrap transition-colors">
                    <img
                      src={getImageUrl(req.properties?.images?.[0]??'https://images.pexels.com/photos/106399/pexels-photo-106399.jpeg?auto=compress&cs=tinysrgb&w=200')}
                      alt="" className="w-16 h-12 rounded-xl object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <Link to={`/property/${req.property_id}`} className="font-medium text-neutral-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition text-sm line-clamp-1">
                        {req.properties?.title}
                      </Link>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400">{req.properties?.area}, {req.properties?.city}</div>
                      <div className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5">Requested {formatDate(req.created_at)}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {req.status==='accepted' && <CheckCircle className="w-4 h-4 text-emerald-500"/>}
                      {req.status==='rejected' && <XCircle className="w-4 h-4 text-rose-500"/>}
                      {req.status==='pending'  && <Clock className="w-4 h-4 text-amber-500"/>}
                      <StatusBadge status={req.status}/>
                      {/* Show "Rate Seller" button for accepted viewings */}
                      {req.status === 'accepted' && seller && (
                        <button
                          onClick={() => setReviewTarget({
                            sellerId: seller.id,
                            sellerName: seller.name,
                            propertyTitle: req.properties?.title ?? 'this property',
                          })}
                          className="flex items-center gap-1.5 text-xs bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200 dark:border-amber-900/40 px-2.5 py-1.5 rounded-lg transition font-medium"
                        >
                          <Star className="w-3.5 h-3.5"/>Rate Seller
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )
        )}
      </div>

      {reviewTarget && (
        <ReviewModal
          seller={{ id: reviewTarget.sellerId, name: reviewTarget.sellerName }}
          propertyTitle={reviewTarget.propertyTitle}
          onClose={() => setReviewTarget(null)}
          onSubmitted={() => setReviewTarget(null)}
        />
      )}
    </div>
  )
}
