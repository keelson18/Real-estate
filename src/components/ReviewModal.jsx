import { useState } from 'react'
import { Star, X, Send } from 'lucide-react'
import { reviewsApi } from '../services/api'
import { useToast } from '../contexts/ToastContext'
import { useAuth } from '../contexts/AuthContext'

export default function ReviewModal({ seller, propertyTitle, onClose, onSubmitted }) {
  const { profile } = useAuth()
  const { success, error: toastError } = useToast()
  const [rating, setRating] = useState(0)
  const [hover, setHover]   = useState(0)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!profile || rating === 0) return
    setSubmitting(true)

    try {
      await reviewsApi.submit({
        reviewee_id:    seller.id,
        reviewer_id:    profile.id,
        reviewer_name:  profile.name,
        reviewer_email: profile.email,
        reviewer_phone: profile.phone,
        rating,
        comment: comment.trim(),
      })
      setSubmitting(false)
      success('Review submitted — thank you!')
      onSubmitted()
      onClose()
    } catch (err) {
      setSubmitting(false)
      toastError(err.message)
    }
  }

  const displayed = hover || rating

  const LABELS = ['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent']

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
    >
      <div className="bg-white dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-800 rounded-2xl shadow-2xl w-full max-w-md transition-colors">
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 dark:border-neutral-800">
          <div>
            <h2 id="review-modal-title" className="text-lg font-bold text-neutral-900 dark:text-white">
              Rate {seller.name}
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 line-clamp-1">Re: {propertyTitle}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Star selector */}
          <div className="text-center">
            <p className="text-sm text-neutral-600 dark:text-neutral-300 mb-3">How was your experience?</p>
            <div
              className="flex justify-center gap-2"
              onMouseLeave={() => setHover(0)}
              role="group"
              aria-label="Star rating"
            >
              {[1, 2, 3, 4, 5].map(n => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  onMouseEnter={() => setHover(n)}
                  aria-label={`${n} star${n > 1 ? 's' : ''}`}
                  className="transition-transform hover:scale-110 active:scale-95"
                >
                  <Star
                    className={`w-9 h-9 transition-colors ${
                      n <= displayed
                        ? 'text-yellow-400 fill-yellow-400'
                        : 'text-neutral-200 dark:text-neutral-700 fill-neutral-200 dark:fill-neutral-700'
                    }`}
                  />
                </button>
              ))}
            </div>
            {displayed > 0 && (
              <p className="text-sm font-semibold text-yellow-600 dark:text-yellow-400 mt-2">
                {LABELS[displayed]}
              </p>
            )}
          </div>

          {/* Written review */}
          <div>
            <label htmlFor="review-comment" className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
              Written review <span className="text-neutral-400 dark:text-neutral-500 font-normal">(optional)</span>
            </label>
            <textarea
              id="review-comment"
              value={comment}
              onChange={e => setComment(e.target.value)}
              rows={4}
              maxLength={500}
              placeholder="Share details about your experience with this seller…"
              className="w-full px-4 py-3 bg-white dark:bg-neutral-850 text-neutral-900 dark:text-white border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
            <p className="text-xs text-neutral-400 dark:text-neutral-500 text-right mt-0.5">{comment.length}/500</p>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl text-neutral-700 dark:text-neutral-300 text-sm font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={rating === 0 || submitting}
              className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2 shadow-sm"
            >
              {submitting
                ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                : <><Send className="w-4 h-4" />Submit Review</>
              }
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
