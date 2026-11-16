import { Router } from 'express'
import {
  getViewings,
  createViewing,
  updateViewingStatus,
} from '../controllers/viewingController'
import { validateViewingInput, validateViewingStatusInput } from '../middleware/validator'
import { requireAuth } from '../middleware/authMiddleware'

const router = Router()

router.use(requireAuth)

router.get('/', getViewings)
router.post('/', validateViewingInput, createViewing)
router.patch('/:id/status', validateViewingStatusInput, updateViewingStatus)

export default router
