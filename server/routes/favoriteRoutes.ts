import { Router } from 'express'
import { getFavorites, toggleFavorite } from '../controllers/reviewController'

const router = Router()

router.get('/', getFavorites)
router.post('/toggle', toggleFavorite)

export default router
