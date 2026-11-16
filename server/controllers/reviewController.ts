import { Response, NextFunction } from 'express'
import { AuthRequest } from '../middleware/authMiddleware'
import { reviewService, favoriteService } from '../services/reviewService'
import { dataStore } from '../db/dataStore'
import { badRequest, notFound } from '../utils/AppError'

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
    // Reviewer identity always comes from the session
    const reviewerId = req.user!.id
    const reviewerName = req.user!.name
    const sellerId = String(req.body.seller_id ?? req.body.reviewee_id)

    if (sellerId === reviewerId) {
      throw badRequest('You cannot review your own account.', 'SELF_REVIEW')
    }

    const seller = await dataStore.getProfile(sellerId)
    if (!seller) {
      throw notFound('The seller account could not be found.', 'SELLER_NOT_FOUND')
    }

    const review = await reviewService.submitReview(reviewerId, reviewerName, {
      ...req.body,
      seller_id: sellerId,
    })
    res.status(201).json({ success: true, data: review, message: 'Review submitted successfully.' })
  } catch (err) {
    next(err)
  }
}

// Favorites
export async function getFavorites(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const favorites = await favoriteService.getUserFavorites(req.user!.id)
    res.json({ success: true, data: favorites })
  } catch (err) {
    next(err)
  }
}

export async function toggleFavorite(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { propertyId } = req.body
    if (!propertyId || typeof propertyId !== 'string') {
      throw badRequest('A property identifier is required.', 'PROPERTY_ID_REQUIRED')
    }

    const property = await dataStore.getPropertyById(propertyId)
    if (!property) {
      throw notFound('Property not found.', 'PROPERTY_NOT_FOUND')
    }

    const result = await favoriteService.toggleFavorite(req.user!.id, propertyId)
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}
