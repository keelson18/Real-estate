import { Router } from 'express'
import { getFavorites, toggleFavorite } from '../controllers/reviewController'
import { requireAuth } from '../middleware/authMiddleware'

const router = Router()

router.use(requireAuth)

router.get('/', getFavorites)
router.post('/toggle', toggleFavorite)

export default router
