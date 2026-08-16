import { Router } from 'express'
import { getSellerReviews, submitReview } from '../controllers/reviewController'
import { validateReviewInput } from '../middleware/validator'

const router = Router()

router.get('/seller/:sellerId', getSellerReviews)
router.post('/', validateReviewInput, submitReview)

export default router
