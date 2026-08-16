import { Link } from 'react-router-dom'
import { MapPin, Maximize2, BedDouble, BadgeCheck, Heart, Star } from 'lucide-react'
import { getImageUrl } from '../lib/supabase'

const typeColors = {
  house:     'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 dark:border dark:border-blue-800/50',
  apartment: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 dark:border dark:border-sky-800/50',
  land:      'bg-green-100 text-green-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border dark:border-emerald-800/50',
  shop:      'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300 dark:border dark:border-orange-800/50',
  office:    'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:border dark:border-slate-700',
}

export default function PropertyCard({ property, isFavorited, onToggleFavorite }) {
  const image = getImageUrl(
    property.images?.[0] ||
    'https://images.pexels.com/photos/106399/pexels-photo-106399.jpeg?auto=compress&cs=tinysrgb&w=800'
  )

  const sellerRating = property.profiles?.avg_rating
  const reviewCount  = property.profiles?.review_count

  return (
    <div className="bg-white dark:bg-neutral-900 rounded-2xl overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 hover:scale-[1.015] transition-all duration-300 ease-out border border-neutral-100 dark:border-neutral-800 group">
      <div className="relative overflow-hidden h-52">
        <Link to={`/property/${property.id}`}>
          <img
            src={image}
            alt={property.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </Link>
        <div className="absolute top-3 left-3 right-12 flex flex-wrap gap-1.5 z-10 pointer-events-none">
          <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize shadow-sm ${typeColors[property.property_type] ?? 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300'}`}>
            {property.property_type}
          </span>
          <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold shadow-sm ${property.transaction_type === 'rent' ? 'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 dark:border dark:border-teal-800/50' : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 dark:border dark:border-rose-800/50'}`}>
            {property.transaction_type === 'rent' ? 'Rent' : 'Sale'}
          </span>
          {property.is_verified && (
            <span className="bg-emerald-500 text-white px-2 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 shadow-sm">
              <BadgeCheck className="w-3.5 h-3.5" />Verified
            </span>
          )}
        </div>
        {onToggleFavorite && (
          <button
            onClick={() => onToggleFavorite(property.id)}
            className="absolute top-3 right-3 w-8 h-8 bg-white/90 dark:bg-neutral-900/90 backdrop-blur-sm rounded-full flex items-center justify-center shadow-md hover:scale-110 transition-transform z-10"
            aria-label={isFavorited ? 'Remove from favorites' : 'Save to favorites'}
          >
            <Heart className={`w-4 h-4 ${isFavorited ? 'fill-red-500 text-red-500' : 'text-neutral-400 dark:text-neutral-300'}`} />
          </button>
        )}
        {property.status !== 'available' && (
          <div className="absolute bottom-3 left-3 bg-neutral-900/80 dark:bg-neutral-950/90 text-white px-2.5 py-1 rounded-lg text-xs font-semibold capitalize backdrop-blur-xs">
            {property.status}
          </div>
        )}
      </div>

      <div className="p-4">
        <Link to={`/property/${property.id}`}>
          <h3 className="font-semibold text-neutral-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition line-clamp-1 mb-1">
            {property.title}
          </h3>
        </Link>
        <div className="flex items-center gap-1 text-neutral-500 dark:text-neutral-400 text-sm mb-3">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span className="line-clamp-1">{property.area}, {property.city}</span>
        </div>

        <div className="flex items-center gap-4 text-sm text-neutral-500 dark:text-neutral-400 mb-3">
          <span className="flex items-center gap-1">
            <Maximize2 className="w-3.5 h-3.5" />{property.size} m²
          </span>
          {property.rooms != null && (
            <span className="flex items-center gap-1">
              <BedDouble className="w-3.5 h-3.5" />{property.rooms} rooms
            </span>
          )}
        </div>

        <div className="flex items-center justify-between">
          <div>
            <span className="text-xl font-bold text-neutral-900 dark:text-white">${property.price.toLocaleString()}</span>
            {property.transaction_type === 'rent' && <span className="text-neutral-400 text-sm">/mo</span>}
          </div>
          <div className="flex items-center gap-2">
            {sellerRating != null && reviewCount != null && reviewCount > 0 && (
              <div className="flex items-center gap-1 text-xs text-neutral-500 dark:text-neutral-400">
                <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                <span className="font-semibold text-neutral-700 dark:text-neutral-300">{Number(sellerRating).toFixed(1)}</span>
                <span className="text-neutral-400 dark:text-neutral-500">({reviewCount})</span>
              </div>
            )}
            {property.profiles && (
              <div className="w-7 h-7 bg-blue-100 dark:bg-blue-950/70 rounded-full flex items-center justify-center text-blue-700 dark:text-blue-300 text-xs font-bold"
                title={property.profiles.name}>
                {property.profiles.name?.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
