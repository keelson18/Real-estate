import { useState } from 'react'
import { Link } from 'react-router-dom'
import { 
  MapPin, 
  Maximize2, 
  BedDouble, 
  BadgeCheck, 
  Heart, 
  Star,
  Image as ImageIcon,
  Sparkles,
  ArrowRight
} from 'lucide-react'
import { getImageUrl } from '../lib/supabaseClient'
import {
  formatCurrency,
  rentalPeriodLabel,
  transactionTypeLabel,
} from '../lib/format'
import {
  AREA_UNIT_LABELS,
  PROPERTY_TYPE_LABELS,
  STATUS_LABELS,
} from '../lib/constants'

const typeColors = {
  house:      'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 dark:border dark:border-blue-800/50',
  apartment:  'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 dark:border dark:border-sky-800/50',
  land:       'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border dark:border-emerald-800/50',
  shop:       'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 dark:border dark:border-amber-800/50',
  office:     'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:border dark:border-slate-700',
  warehouse:  'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300 dark:border dark:border-orange-800/50',
  commercial: 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300 dark:border dark:border-violet-800/50',
  mixed_use:  'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 dark:border dark:border-teal-800/50',
}

export default function PropertyCard({ 
  property, 
  isFavorited = false, 
  onToggleFavorite,
  layout = 'grid', // 'grid' | 'list'
  showQuickAction = false,
}) {
  const [imgSrc, setImgSrc] = useState(() => {
    const raw = property.images?.[0]
    return raw ? getImageUrl(raw) : null
  })
  const [imgLoaded, setImgLoaded] = useState(false)
  const [isHovered, setIsHovered] = useState(false)

  const rawRating = Number(property.profiles?.avg_rating)
  const isValidRating = !isNaN(rawRating) && rawRating > 0
  const reviewCount = Number(property.profiles?.review_count) || 0
  const sellerName = property.profiles?.name || 'Verified Seller'
  const imageCount = Array.isArray(property.images) ? property.images.length : 1

  // Never substitute a stock photo for a listing that has no real image.
  const handleImageError = () => setImgSrc(null)

  const currency = property.currency || 'GHS'
  const formattedPrice = formatCurrency(property.price, { currency })
  const rentalSuffix = property.transaction_type === 'sale'
    ? null
    : `/ ${rentalPeriodLabel(property.rental_frequency)}`
  const areaUnit = AREA_UNIT_LABELS[property.area_unit] || 'm²'
  const typeLabel = PROPERTY_TYPE_LABELS[property.property_type] || property.property_type
  const transactionLabel = transactionTypeLabel(property.transaction_type)
  const statusLabel = STATUS_LABELS[property.status] || property.status

  const renderImage = () => {
    if (!imgSrc) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-neutral-100 dark:bg-neutral-800 text-neutral-400">
          <ImageIcon className="w-8 h-8" />
          <span className="text-xs font-medium">No photo provided</span>
        </div>
      )
    }
    return (
      <img
        src={imgSrc}
        alt={property.title}
        onError={handleImageError}
        onLoad={() => setImgLoaded(true)}
        className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${imgLoaded ? 'opacity-100' : 'opacity-0'}`}
      />
    )
  }

  if (layout === 'list') {
    return (
      <div 
        className="bg-white dark:bg-neutral-900 rounded-2xl overflow-hidden shadow-xs hover:shadow-xl transition-all duration-300 border border-neutral-200/80 dark:border-neutral-800 flex flex-col sm:flex-row group"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* List Image Column */}
        <div className="relative w-full sm:w-72 sm:min-w-[288px] h-52 sm:h-auto overflow-hidden shrink-0 bg-neutral-100 dark:bg-neutral-800">
          <Link to={`/property/${property.id}`} className="block w-full h-full">
            {renderImage()}
          </Link>
          
          {/* Top Badges */}
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 z-10 pointer-events-none">
            <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize shadow-xs backdrop-blur-xs ${typeColors[property.property_type] ?? 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300'}`}>
              {typeLabel}
            </span>
            <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold shadow-xs backdrop-blur-xs ${
              property.transaction_type === 'rent' 
                ? 'bg-teal-100 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300 dark:border dark:border-teal-800/50' 
                : 'bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 dark:border dark:border-rose-800/50'
            }`}>
              {transactionLabel}
            </span>
          </div>

          {/* Favorite Button */}
          {onToggleFavorite && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                onToggleFavorite(property.id)
              }}
              className="absolute top-3 right-3 w-8 h-8 bg-white/90 dark:bg-neutral-900/90 backdrop-blur-md rounded-full flex items-center justify-center shadow-md hover:scale-110 active:scale-95 transition-transform z-10"
              aria-label={isFavorited ? 'Remove from favorites' : 'Save to favorites'}
            >
              <Heart className={`w-4 h-4 transition-colors ${isFavorited ? 'fill-rose-500 text-rose-500' : 'text-neutral-500 dark:text-neutral-400 hover:text-rose-500'}`} />
            </button>
          )}

          {/* Image Count Indicator */}
          {imageCount > 1 && (
            <div className="absolute bottom-3 right-3 bg-neutral-950/70 text-white px-2 py-0.5 rounded-md text-[11px] font-medium flex items-center gap-1 backdrop-blur-xs">
              <ImageIcon className="w-3 h-3" />
              <span>{imageCount} photos</span>
            </div>
          )}
        </div>

        {/* List Content Column */}
        <div className="p-5 flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-1 text-xs text-neutral-500 dark:text-neutral-400">
                <MapPin className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                <span className="font-medium text-neutral-700 dark:text-neutral-300">{property.area}</span>, {property.city}
              </div>
              {property.is_verified && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/40">
                  <BadgeCheck className="w-3 h-3" /> Verified Listing
                </span>
              )}
            </div>

            <Link to={`/property/${property.id}`}>
              <h3 className="text-lg font-bold text-neutral-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition line-clamp-1 mb-2">
                {property.title}
              </h3>
            </Link>

            {property.description && (
              <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-2 mb-3">
                {property.description}
              </p>
            )}

            {/* Specifications */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-neutral-600 dark:text-neutral-400 mb-3">
              {property.size && (
                <span className="flex items-center gap-1 bg-neutral-50 dark:bg-neutral-800/60 px-2.5 py-1 rounded-lg">
                  <Maximize2 className="w-3.5 h-3.5 text-neutral-400" />
                  <strong>{property.size}</strong> {areaUnit}
                </span>
              )}
              {property.rooms != null && (
                <span className="flex items-center gap-1 bg-neutral-50 dark:bg-neutral-800/60 px-2.5 py-1 rounded-lg">
                  <BedDouble className="w-3.5 h-3.5 text-neutral-400" />
                  <strong>{property.rooms}</strong> rooms
                </span>
              )}
              {property.status && property.status !== 'available' && (
                <span className="capitalize px-2 py-0.5 rounded text-[11px] font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300">
                  Status: {statusLabel}
                </span>
              )}
            </div>
          </div>

          {/* List Footer */}
          <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between flex-wrap gap-2">
            <div>
              <div className="text-xs text-neutral-400">Price</div>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-extrabold text-neutral-900 dark:text-white tracking-tight">
                  {formattedPrice}
                </span>
                {rentalSuffix && (
                  <span className="text-xs text-neutral-400 font-medium">{rentalSuffix}</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              {isValidRating && reviewCount > 0 && (
                <div className="flex items-center gap-1 text-xs bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 px-2 py-1 rounded-lg border border-amber-200 dark:border-amber-900/40">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span className="font-bold">{rawRating.toFixed(1)}</span>
                  <span className="text-neutral-400">({reviewCount})</span>
                </div>
              )}

              <Link
                to={`/property/${property.id}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition active:scale-95"
              >
                <span>View Details</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Default Grid Layout Card
  return (
    <div 
      className="bg-white dark:bg-neutral-900 rounded-2xl overflow-hidden shadow-xs hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 ease-out border border-neutral-200/80 dark:border-neutral-800 flex flex-col group"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Card Image Container */}
      <div className="relative overflow-hidden h-52 sm:h-56 bg-neutral-100 dark:bg-neutral-800">
        <Link to={`/property/${property.id}`} className="block w-full h-full">
          {renderImage()}
        </Link>

        {/* Top Badges */}
        <div className="absolute top-3 left-3 right-12 flex flex-wrap gap-1.5 z-10 pointer-events-none">
          <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize shadow-xs backdrop-blur-xs ${typeColors[property.property_type] ?? 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300'}`}>
            {typeLabel}
          </span>
          <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold shadow-xs backdrop-blur-xs ${
            property.transaction_type === 'rent' 
              ? 'bg-teal-100 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300 dark:border dark:border-teal-800/50' 
              : 'bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 dark:border dark:border-rose-800/50'
          }`}>
            {transactionLabel}
          </span>
          {property.is_verified && (
            <span className="bg-emerald-500 text-white px-2 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 shadow-xs">
              <BadgeCheck className="w-3.5 h-3.5" />
              <span>Verified</span>
            </span>
          )}
        </div>

        {/* Favorite Heart Button */}
        {onToggleFavorite && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onToggleFavorite(property.id)
            }}
            className="absolute top-3 right-3 w-8 h-8 bg-white/90 dark:bg-neutral-900/90 backdrop-blur-md rounded-full flex items-center justify-center shadow-md hover:scale-110 active:scale-95 transition-transform z-10"
            aria-label={isFavorited ? 'Remove from favorites' : 'Save to favorites'}
          >
            <Heart className={`w-4 h-4 transition-colors ${isFavorited ? 'fill-rose-500 text-rose-500' : 'text-neutral-500 dark:text-neutral-400 hover:text-rose-500'}`} />
          </button>
        )}

        {/* Status indicator (if not available) */}
        {property.status && property.status !== 'available' && (
          <div className="absolute bottom-3 left-3 bg-neutral-950/85 text-white px-2.5 py-1 rounded-lg text-xs font-semibold capitalize backdrop-blur-xs border border-white/10">
            {statusLabel}
          </div>
        )}

        {/* Image count pill */}
        {imageCount > 1 && (
          <div className="absolute bottom-3 right-3 bg-neutral-950/70 text-white px-2 py-0.5 rounded-md text-[11px] font-medium flex items-center gap-1 backdrop-blur-xs">
            <ImageIcon className="w-3 h-3" />
            <span>{imageCount}</span>
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Location details */}
          <div className="flex items-center gap-1.5 text-neutral-500 dark:text-neutral-400 text-xs mb-1.5">
            <MapPin className="w-3.5 h-3.5 text-blue-500 shrink-0" />
            <span className="line-clamp-1 font-medium text-neutral-700 dark:text-neutral-300">
              {property.area}, {property.city}
            </span>
          </div>

          {/* Title */}
          <Link to={`/property/${property.id}`} className="block">
            <h3 className="font-bold text-neutral-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition text-base line-clamp-1 mb-2">
              {property.title}
            </h3>
          </Link>

          {/* Specifications / Dimensions */}
          <div className="flex items-center gap-4 text-xs text-neutral-500 dark:text-neutral-400 mb-4">
            {property.size != null && (
              <span className="flex items-center gap-1 bg-neutral-50 dark:bg-neutral-800/60 px-2 py-1 rounded-md">
                <Maximize2 className="w-3.5 h-3.5 text-neutral-400" />
                <span><strong>{property.size}</strong> {areaUnit}</span>
              </span>
            )}
            {property.rooms != null && (
              <span className="flex items-center gap-1 bg-neutral-50 dark:bg-neutral-800/60 px-2 py-1 rounded-md">
                <BedDouble className="w-3.5 h-3.5 text-neutral-400" />
                <span><strong>{property.rooms}</strong> rooms</span>
              </span>
            )}
          </div>
        </div>

        {/* Card Footer: Price & Owner/Seller Details */}
        <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase font-semibold tracking-wider text-neutral-400">
              {property.transaction_type === 'rent' ? 'Rental Rate' : 'Listing Price'}
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-xl sm:text-2xl font-extrabold text-neutral-900 dark:text-white tracking-tight">
                {formattedPrice}
              </span>
              {rentalSuffix && (
                <span className="text-xs text-neutral-400 font-medium">{rentalSuffix}</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isValidRating && reviewCount > 0 && (
              <div 
                className="flex items-center gap-1 text-xs text-neutral-600 dark:text-neutral-300 bg-neutral-50 dark:bg-neutral-800 px-2 py-1 rounded-lg border border-neutral-200/60 dark:border-neutral-700/60"
                title={`Seller Rating: ${rawRating.toFixed(1)} (${reviewCount} reviews)`}
              >
                <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                <span className="font-bold">{rawRating.toFixed(1)}</span>
              </div>
            )}

            {property.profiles?.name && (
              <div 
                className="w-7 h-7 bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 rounded-full flex items-center justify-center text-xs font-bold ring-2 ring-white dark:ring-neutral-900 shrink-0"
                title={sellerName}
              >
                {property.profiles.avatar_url ? (
                  <img 
                    src={getImageUrl(property.profiles.avatar_url)} 
                    alt={sellerName}
                    className="w-full h-full rounded-full object-cover" 
                  />
                ) : (
                  sellerName.charAt(0).toUpperCase()
                )}
              </div>
            )}
          </div>
        </div>

        {/* Optional Action Bar on Hover / Prop */}
        {showQuickAction && (
          <div className="mt-3 pt-2">
            <Link
              to={`/property/${property.id}`}
              className="w-full py-2 bg-neutral-100 hover:bg-blue-600 hover:text-white dark:bg-neutral-800 dark:hover:bg-blue-600 text-neutral-700 dark:text-neutral-200 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition"
            >
              <span>Inspect Details</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
