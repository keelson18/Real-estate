import { Router } from 'express'
import { getSellerReviews, submitReview } from '../controllers/reviewController'
import { validateReviewInput } from '../middleware/validator'
import { requireAuth } from '../middleware/authMiddleware'

const router = Router()

router.get('/seller/:sellerId', getSellerReviews)
router.post('/', requireAuth, validateReviewInput, submitReview)

export default router
