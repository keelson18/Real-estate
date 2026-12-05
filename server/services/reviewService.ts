import { dataStore } from '../db/dataStore'
import { Review, Property } from '../types'

export class ReviewService {
  async getSellerReviews(sellerId: string): Promise<{ reviews: Review[]; avgRating: number; totalCount: number }> {
    const reviews = await dataStore.listReviewsForSeller(sellerId)
    const totalCount = reviews.length
    const avgRating = totalCount > 0 ? Number((reviews.reduce((acc, r) => acc + r.rating, 0) / totalCount).toFixed(1)) : 0
    return { reviews, avgRating, totalCount }
  }

  async submitReview(
    reviewerId: string,
    reviewerName: string,
    data: { seller_id: string; property_id?: string; rating: number; comment: string }
  ): Promise<Review> {
    const review = await dataStore.createReview({
      seller_id: data.seller_id,
      reviewer_id: reviewerId,
      property_id: data.property_id,
      rating: data.rating,
      comment: data.comment,
      // There is no completed purchase record to verify this review against.
      is_verified_buyer: false,
      reviewer_name: reviewerName,
    })

    await dataStore.logAudit({
      actor_id: reviewerId,
      actor_email: 'reviewer',
      action: 'SELLER_REVIEWED',
      target_type: 'seller',
      target_id: data.seller_id,
      metadata: { rating: data.rating },
    })

    return review
  }
}

export class FavoriteService {
  async getUserFavorites(userId: string): Promise<Property[]> {
    return dataStore.getFavorites(userId)
  }

  async toggleFavorite(userId: string, propertyId: string): Promise<{ isFavorited: boolean }> {
    return dataStore.toggleFavorite(userId, propertyId)
  }
}

export const reviewService = new ReviewService()
export const favoriteService = new FavoriteService()
