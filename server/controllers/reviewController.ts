import { Response, NextFunction } from 'express'
import { AuthRequest } from '../middleware/authMiddleware'
import { reviewService, favoriteService } from '../services/reviewService'

// Reviews
export async function getSellerReviews(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const sellerId = req.params.sellerId as string
    const data = await reviewService.getSellerReviews(sellerId)
    res.json({ success: true, data })
  } catch (err) {
    next(err)
  }
}

export async function submitReview(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const reviewerId = req.user?.id || req.body.reviewer_id || 'usr-buyer-01'
    const reviewerName = req.user?.name || req.body.reviewer_name || 'Alex Morgan'

    const review = await reviewService.submitReview(reviewerId, reviewerName, req.body)
    res.status(201).json({ success: true, data: review, message: 'Review submitted successfully.' })
  } catch (err) {
    next(err)
  }
}

// Favorites
export async function getFavorites(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.id || (req.query.userId as string) || 'usr-buyer-01'
    const favorites = await favoriteService.getUserFavorites(userId)
    res.json({ success: true, data: favorites })
  } catch (err) {
    next(err)
  }
}

export async function toggleFavorite(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.id || req.body.userId || 'usr-buyer-01'
    const { propertyId } = req.body

    const result = await favoriteService.toggleFavorite(userId, propertyId)
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}
