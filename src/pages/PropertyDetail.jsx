import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  MapPin, Maximize2, BedDouble, BadgeCheck, Heart, ChevronLeft,
  Phone, Mail, MessageCircle, Star, Send, Eye, Calendar, Building2, ChevronRight, Share2,
} from 'lucide-react'
import { getImageUrl, whatsappHref } from '../lib/supabase'
import { propertiesApi, viewingsApi, messagesApi, reviewsApi, favoritesApi } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { formatDate, formatCurrency, rentalPeriodLabel } from '../lib/format'
import { AREA_UNIT_LABELS, PROPERTY_TYPE_LABELS } from '../lib/constants'
import ReviewModal from '../components/ReviewModal'
import { StatusBadge } from '../components/ui/Badge'
import { PropertyDetailSkeleton } from '../components/ui/Skeleton'
import { ErrorState } from '../components/ui/ErrorState'
import ErrorBoundary from '../components/ui/ErrorBoundary'

import { stringToHue } from '../lib/format'

function StarDisplay({ rating, count }) {
  const numRating = typeof rating === 'number' && !isNaN(rating) ? rating : Number(rating) || 0
  const numCount = typeof count === 'number' && !isNaN(count) ? count : Number(count) || 0
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <div className="flex">
        {[1, 2, 3, 4, 5].map(n => (
          <Star key={n} className={`w-4 h-4 ${n <= Math.round(numRating) ? 'text-yellow-400 fill-yellow-400' : 'text-neutral-200 dark:text-neutral-700 fill-neutral-200 dark:fill-neutral-700'}`} />
        ))}
      </div>
      <span className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">{numRating.toFixed(1)}</span>
      <span className="text-xs text-neutral-400 dark:text-neutral-500">({numCount} review{numCount !== 1 ? 's' : ''})</span>
    </div>
  )
}

function ContactButton({ href, icon: Icon, label, color, onClick }) {
  const cls = `flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl text-sm font-semibold transition hover:opacity-90 active:scale-[.98] min-h-[44px] touch-manipulation ${color}`
  if (href && href !== '#') {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        <Icon className="w-4 h-4 shrink-0" />
        <span className="truncate">{label}</span>
      </a>
    )
  }
  return (
    <button type="button" onClick={onClick} className={cls}>
      <Icon className="w-4 h-4 shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  )
}

export default function PropertyDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const { success, error: toastError } = useToast()

  const [property, setProperty]             = useState(null)
  const [sellerRating, setSellerRating]     = useState(null)
  const [reviews, setReviews]               = useState([])
  const [viewingRequest, setViewingRequest] = useState(null)
  const [isFavorited, setIsFavorited]       = useState(false)
  const [activeImage, setActiveImage]       = useState(0)
  const [msgText, setMsgText]               = useState('')
  const [sending, setSending]               = useState(false)
  const [requestLoading, setRequestLoading] = useState(false)
  const [showReviewModal, setShowReviewModal] = useState(false)
  const [existingReview, setExistingReview] = useState(null)
  const [fetchError, setFetchError]         = useState(null)
  const [loading, setLoading]               = useState(true)

  useEffect(() => {
    if (id) fetchAll(id)
  }, [id, user])

  const fetchAll = async (propId) => {
    setLoading(true)
    setFetchError(null)
    try {
      // Fetch property details immediately without artificial delays
      const prop = await propertiesApi.getById(propId, true)

      if (!prop) {
        setFetchError('Property not found or may have been removed.')
        setLoading(false)
        return
      }
      setProperty(prop)
      // Transition immediately from skeleton to actual property details
      setLoading(false)

      // Fetch supplementary details (reviews, favorites, viewing requests) in background
      const [reviewData, favList, viewingList] = await Promise.all([
        reviewsApi.getSellerReviews(prop.owner_id).catch(() => ({ reviews: [], avgRating: 0, totalCount: 0 })),
        user ? favoritesApi.list(user.id).catch(() => []) : Promise.resolve([]),
        user ? viewingsApi.list({ userId: user.id }).catch(() => []) : Promise.resolve([]),
      ])

      setSellerRating({ avg_rating: reviewData.avgRating, review_count: reviewData.totalCount })
      setReviews(reviewData.reviews || [])
      setIsFavorited(favList?.some(f => f.id === propId))
      const myVr = viewingList?.find(v => v.property_id === propId)
      if (myVr) setViewingRequest(myVr)
      const myRev = reviewData.reviews?.find(r => r.reviewer_id === user?.id)
      if (myRev) setExistingReview(myRev)
    } catch (err) {
      setFetchError(err.message || 'Unable to load property details')
      setLoading(false)
    }
  }

  const handleShare = async () => {
    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(window.location.href)
        success('Property link copied to clipboard!')
      } catch (_) {
        success('Property link ready to share!')
      }
    } else {
      success('Property link ready!')
    }
  }

  const toggleFavorite = async () => {
    if (!user) {
      toastError('Please log in to save properties to your favorites')
      navigate('/login')
      return
    }
    if (!property) return
    try {
      const res = await favoritesApi.toggle(user.id, property.id)
      setIsFavorited(res.isFavorited)
      if (res.isFavorited) {
        success('Saved to your favorites!')
      } else {
        success('Removed from favorites')
      }
    } catch (err) {
      toastError(err.message || 'Failed to update favorites')
    }
  }

  const requestViewing = async () => {
    if (!user) { navigate('/login'); return }
    if (!property) return
    setRequestLoading(true)
    try {
      const data = await viewingsApi.create({
        property_id: property.id,
        user_id: user.id,
        user_name: profile?.name || 'Buyer',
        requested_date: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
      })
      setRequestLoading(false)
      if (data) setViewingRequest(data)
      success('Viewing requested!')
    } catch (err) {
      setRequestLoading(false)
      toastError(err.message)
    }
  }

  const sendMessage = async (e) => {
    e.preventDefault()
    if (!user || !property || !msgText.trim()) return
    setSending(true)
    try {
      await messagesApi.send({
        property_id: property.id,
        sender_id: user.id,
        sender_name: profile?.name || 'Buyer',
        receiver_id: property.owner_id,
        content: msgText.trim(),
      })
      setSending(false)
      setMsgText('')
      success('Message sent!')
    } catch (err) {
      setSending(false)
      toastError(err.message)
    }
  }

  const images = property?.images?.length ? property.images : [
    'https://images.pexels.com/photos/106399/pexels-photo-106399.jpeg?auto=compress&cs=tinysrgb&w=800',
  ]

  const seller = property?.profiles
  const isOwner = user?.id === property?.owner_id
  const whatsappMsg = property
    ? `Hi ${seller?.name ?? 'there'}, I'm interested in your property: "${property.title}" listed on XProperty.`
    : ''

  if (loading) {
    return <PropertyDetailSkeleton />
  }

  if (fetchError || !property) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-6 bg-neutral-50 dark:bg-neutral-950 transition-colors">
        <ErrorState
          title={fetchError ? 'Failed to load property details' : 'Property Not Found'}
          message={fetchError || 'The property you are looking for does not exist or has been removed from the platform.'}
          onRetry={id ? () => fetchAll(id) : undefined}
          retryLabel="Retry Loading"
        />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 pb-16 transition-colors">
      {/* Breadcrumb */}
      <div className="bg-white dark:bg-neutral-900 border-b border-neutral-100 dark:border-neutral-800 sticky top-0 z-30 transition-colors">
        <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-3 flex items-center justify-between gap-4 text-sm">
          <div className="flex items-center gap-2 min-w-0">
            <Link to="/explore" className="text-neutral-500 dark:text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400 transition shrink-0">Listings</Link>
            <ChevronRight className="w-4 h-4 text-neutral-300 dark:text-neutral-600 shrink-0" />
            <span className="text-neutral-900 dark:text-white font-medium truncate">{property.title}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleShare}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-xs font-semibold transition bg-white dark:bg-neutral-900"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Share</span>
            </button>
            <button
              onClick={toggleFavorite}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${
                isFavorited
                  ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/80'
                  : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200 bg-white dark:bg-neutral-900'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isFavorited ? 'fill-rose-500 text-rose-500' : ''}`} />
              <span className="hidden sm:inline">{isFavorited ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* Left: Images + Details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Image gallery */}
            <div className="bg-white dark:bg-neutral-900 rounded-2xl overflow-hidden border border-neutral-100 dark:border-neutral-800 shadow-sm transition-colors">
              <div className="relative group">
                <img
                  src={getImageUrl(images[activeImage])}
                  alt={property.title}
                  className="w-full h-72 sm:h-96 object-cover"
                />
                {property.is_verified && (
                  <div className="absolute top-4 left-4 flex items-center gap-1.5 bg-emerald-500 text-white text-xs font-semibold px-3 py-1.5 rounded-xl shadow">
                    <BadgeCheck className="w-3.5 h-3.5" />Verified
                  </div>
                )}
                <StatusBadge status={property.status} />
                <button
                  onClick={toggleFavorite}
                  className="absolute top-4 right-4 w-10 h-10 bg-white/90 dark:bg-neutral-900/90 backdrop-blur-sm rounded-full flex items-center justify-center shadow hover:scale-110 transition-transform"
                  aria-label={isFavorited ? 'Remove from favorites' : 'Save to favorites'}
                >
                  <Heart className={`w-5 h-5 transition ${isFavorited ? 'fill-rose-500 text-rose-500' : 'text-neutral-500 dark:text-neutral-400'}`} />
                </button>
                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveImage(i => Math.max(0, i - 1))}
                      disabled={activeImage === 0}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-white/90 dark:bg-neutral-900/90 rounded-full flex items-center justify-center shadow opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition disabled:opacity-30 text-neutral-800 dark:text-neutral-200 min-w-[36px] min-h-[36px]"
                      aria-label="Previous image"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveImage(i => Math.min(images.length - 1, i + 1))}
                      disabled={activeImage === images.length - 1}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-white/90 dark:bg-neutral-900/90 rounded-full flex items-center justify-center shadow opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition disabled:opacity-30 text-neutral-800 dark:text-neutral-200 min-w-[36px] min-h-[36px]"
                      aria-label="Next image"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>
              {images.length > 1 && (
                <div className="flex gap-2 px-4 pb-4 pt-3 overflow-x-auto">
                  {images.map((img, i) => (
                    <button
                      key={i}
                      onClick={() => setActiveImage(i)}
                      className={`shrink-0 w-16 h-12 rounded-lg overflow-hidden border-2 transition ${i === activeImage ? 'border-blue-500' : 'border-transparent opacity-60 hover:opacity-100'}`}
                    >
                      <img src={getImageUrl(img)} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Property details */}
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 shadow-sm p-6 transition-colors">
              <div className="flex flex-wrap items-start gap-3 justify-between mb-4">
                <div>
                  <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">{property.title}</h1>
                  <div className="flex items-center gap-1.5 text-neutral-500 dark:text-neutral-400 text-sm mt-1">
                    <MapPin className="w-4 h-4 text-neutral-400" />
                    <span>{property.area}, {property.city}</span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-2xl font-black text-blue-600 dark:text-blue-400">
                    {formatCurrency(property.price, { currency: property.currency, compact: false })}
                  </div>
                  {property.transaction_type !== 'sale' && (
                    <div className="text-xs text-neutral-400 dark:text-neutral-500">
                      /{rentalPeriodLabel(property.rental_frequency)}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-3 mb-5">
                <div className="flex items-center gap-1.5 text-sm text-neutral-600 dark:text-neutral-300 bg-neutral-50 dark:bg-neutral-800 rounded-xl px-3 py-2 border border-neutral-100 dark:border-neutral-750">
                  <Maximize2 className="w-4 h-4 text-neutral-400" />{property.size} {AREA_UNIT_LABELS[property.area_unit] || 'm²'}
                </div>
                {property.rooms != null && (
                  <div className="flex items-center gap-1.5 text-sm text-neutral-600 dark:text-neutral-300 bg-neutral-50 dark:bg-neutral-800 rounded-xl px-3 py-2 border border-neutral-100 dark:border-neutral-750">
                    <BedDouble className="w-4 h-4 text-neutral-400" />{property.rooms} rooms
                  </div>
                )}
                <div className="flex items-center gap-1.5 text-sm text-neutral-600 dark:text-neutral-300 bg-neutral-50 dark:bg-neutral-800 rounded-xl px-3 py-2 capitalize border border-neutral-100 dark:border-neutral-750">
                  <Building2 className="w-4 h-4 text-neutral-400" />{PROPERTY_TYPE_LABELS[property.property_type] || property.property_type}
                </div>
              </div>

              {property.description && (
                <div>
                  <h3 className="font-semibold text-neutral-900 dark:text-white mb-2 text-sm">About this property</h3>
                  <p className="text-neutral-600 dark:text-neutral-300 text-sm leading-relaxed">{property.description}</p>
                </div>
              )}
            </div>

            {/* REVIEWS SECTION */}
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 shadow-sm p-6 transition-colors">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                  <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                  Seller Reviews
                  {sellerRating && sellerRating.review_count > 0 && (
                    <StarDisplay rating={sellerRating.avg_rating} count={sellerRating.review_count} />
                  )}
                </h2>
                {user && !isOwner && (
                  <button
                    onClick={() => setShowReviewModal(true)}
                    className={`flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-xl transition ${
                      existingReview
                        ? 'bg-yellow-50 dark:bg-yellow-950/60 text-yellow-700 dark:text-yellow-300 hover:bg-yellow-100 dark:hover:bg-yellow-900/60 border border-yellow-200 dark:border-yellow-900/40'
                        : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-900/40'
                    }`}
                  >
                    <Star className="w-4 h-4" />
                    {existingReview ? 'Edit Review' : 'Leave Review'}
                  </button>
                )}
              </div>

              {reviews.length === 0 ? (
                <div className="text-center py-8 text-neutral-400 dark:text-neutral-500">
                  <Star className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No reviews yet. Be the first to review this seller.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {reviews.map(r => (
                    <div key={r.id} className="border border-neutral-100 dark:border-neutral-800 rounded-2xl p-4 bg-neutral-50/50 dark:bg-neutral-850/50">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0 shadow-2xs"
                            style={{ backgroundColor: `hsl(${stringToHue(r.reviewer_name)},55%,48%)` }}
                          >
                            {(r.reviewer_name || 'U').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">{r.reviewer_name}</div>
                            <div className="text-xs text-neutral-400 dark:text-neutral-500">{formatDate(r.created_at)}</div>
                          </div>
                        </div>
                        <div className="flex shrink-0">
                          {[1,2,3,4,5].map(n => (
                            <Star key={n} className={`w-3.5 h-3.5 ${n <= r.rating ? 'text-yellow-400 fill-yellow-400' : 'text-neutral-200 dark:text-neutral-700 fill-neutral-200 dark:fill-neutral-700'}`} />
                          ))}
                        </div>
                      </div>
                      {r.comment && <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">{r.comment}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Seller Contact Card */}
          <div className="space-y-4 lg:sticky lg:top-20">
            {isOwner ? (
              <div className="bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900/60 rounded-2xl p-5 text-center transition-colors">
                <Building2 className="w-8 h-8 text-blue-500 dark:text-blue-400 mx-auto mb-2" />
                <p className="font-semibold text-blue-900 dark:text-blue-200">This is your listing</p>
                <Link to="/dashboard" className="mt-3 block text-sm text-blue-600 dark:text-blue-400 hover:underline font-medium">
                  Manage in Dashboard
                </Link>
              </div>
            ) : (
              <>
                {/* Seller Profile Card */}
                <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 shadow-sm p-5 transition-colors">
                  <h3 className="text-sm font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide mb-4">Listed by</h3>
                  <div className="flex items-center gap-3 mb-4">
                    <div
                      className="w-12 h-12 rounded-full flex items-center justify-center text-white text-lg font-bold shrink-0 shadow-2xs"
                      style={{ backgroundColor: `hsl(${stringToHue(seller?.name || seller?.email || 'Seller')},55%,48%)` }}
                    >
                      {(seller?.name || 'S').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-neutral-900 dark:text-white text-base">{seller?.name ?? 'Seller'}</div>
                      {sellerRating && sellerRating.review_count > 0 && (
                        <StarDisplay rating={sellerRating.avg_rating} count={sellerRating.review_count} />
                      )}
                      {seller?.id_verified && (
                        <div className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 mt-0.5 font-medium">
                          <BadgeCheck className="w-3.5 h-3.5" />ID Verified
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Contact info */}
                  {user && seller && (
                    <div className="space-y-2 mb-4 p-3 bg-neutral-50 dark:bg-neutral-800/70 rounded-xl border border-neutral-100 dark:border-neutral-750">
                      <div className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-200">
                        <Phone className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                        <a href={`tel:${seller.phone}`} className="hover:text-blue-600 dark:hover:text-blue-400 transition font-medium">
                          {seller.phone}
                        </a>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-200">
                        <Mail className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                        <a href={`mailto:${seller.email}`} className="hover:text-blue-600 dark:hover:text-blue-400 transition truncate">
                          {seller.email}
                        </a>
                      </div>
                    </div>
                  )}

                  {/* 4 Contact buttons */}
                  {user ? (
                    <div className="grid grid-cols-2 gap-2">
                      <ContactButton
                        href={`tel:${seller?.phone}`}
                        icon={Phone}
                        label="Call"
                        color="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-900/40"
                      />
                      <ContactButton
                        href={seller ? whatsappHref(seller.phone, whatsappMsg) : '#'}
                        icon={MessageCircle}
                        label="WhatsApp"
                        color="bg-green-500 text-white hover:bg-green-600 shadow-sm"
                      />
                      <ContactButton
                        href={`mailto:${seller?.email}?subject=${encodeURIComponent(`Inquiry: ${property.title}`)}`}
                        icon={Mail}
                        label="Email"
                        color="bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-900/40"
                      />
                      <ContactButton
                        href="#in-app-message"
                        icon={MessageCircle}
                        label="Message"
                        color="bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700 border border-neutral-200 dark:border-neutral-700"
                        onClick={() => {
                          document.getElementById('in-app-message')?.scrollIntoView({ behavior: 'smooth' })
                        }}
                      />
                    </div>
                  ) : (
                    <div className="text-center py-4">
                      <p className="text-sm text-neutral-500 dark:text-neutral-400 mb-3">Sign in to see seller contact details</p>
                      <Link
                        to="/login"
                        className="block w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl text-sm transition shadow-sm"
                      >
                        Sign In to Contact
                      </Link>
                    </div>
                  )}
                </div>

                {/* Viewing Request */}
                {user && (
                  <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 shadow-sm p-5 transition-colors">
                    <h3 className="text-sm font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-2 mb-3">
                      <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      Request a Viewing
                    </h3>
                    {viewingRequest ? (
                      <div className={`flex items-center gap-2 text-sm font-medium px-3 py-2.5 rounded-xl ${
                        viewingRequest.status === 'accepted' ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40' :
                        viewingRequest.status === 'rejected' ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/40' :
                        'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40'
                      }`}>
                        <StatusBadge status={viewingRequest.status} />
                        <span className="capitalize">{viewingRequest.status}</span>
                      </div>
                    ) : (
                      <button
                        onClick={requestViewing}
                        disabled={requestLoading || property.status !== 'available'}
                        className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-semibold py-2.5 rounded-xl text-sm transition flex items-center justify-center gap-2 shadow-sm"
                      >
                        {requestLoading
                          ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          : <><Eye className="w-4 h-4" />Schedule Viewing</>
                        }
                      </button>
                    )}
                  </div>
                )}

                {/* In-app message */}
                {user && (
                  <div id="in-app-message" className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 shadow-sm p-5 scroll-mt-24 transition-colors">
                    <h3 className="text-sm font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-2 mb-3">
                      <MessageCircle className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      Send a Message
                    </h3>
                    <form onSubmit={sendMessage} className="flex flex-col gap-2">
                      <textarea
                        value={msgText}
                        onChange={e => setMsgText(e.target.value)}
                        rows={3}
                        placeholder="Hi, I'm interested in this property…"
                        className="w-full px-4 py-3 bg-white dark:bg-neutral-850 text-neutral-900 dark:text-white border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                      />
                      <button
                        type="submit"
                        disabled={sending || !msgText.trim()}
                        className="w-full bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:text-white disabled:opacity-40 text-white font-semibold py-2.5 rounded-xl text-sm transition flex items-center justify-center gap-2"
                      >
                        {sending
                          ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          : <><Send className="w-4 h-4" />Send Message</>
                        }
                      </button>
                    </form>
                    <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-2">
                      Your contact info will be shared with the seller automatically.
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {showReviewModal && seller && (
        <ReviewModal
          seller={{ id: seller.id, name: seller.name }}
          propertyTitle={property.title}
          onClose={() => setShowReviewModal(false)}
          onSubmitted={() => {
            if (id) fetchAll(id)
          }}
        />
      )}
    </div>
  )
}
