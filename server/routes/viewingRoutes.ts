import { Router } from 'express'
import {
  getViewings,
  createViewing,
  updateViewingStatus,
} from '../controllers/viewingController'
import { validateViewingInput } from '../middleware/validator'

const router = Router()

router.get('/', getViewings)
router.post('/', validateViewingInput, createViewing)
router.patch('/:id/status', updateViewingStatus)

export default router
