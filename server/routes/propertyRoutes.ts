import { Router } from 'express'
import {
  getProperties,
  getPropertyById,
  createProperty,
  updateProperty,
  deleteProperty,
} from '../controllers/propertyController'
import { validatePropertyInput } from '../middleware/validator'
import { requireAuth } from '../middleware/authMiddleware'

const router = Router()

router.get('/', getProperties)
router.get('/:id', getPropertyById)
router.post('/', validatePropertyInput, createProperty)
router.patch('/:id', updateProperty)
router.delete('/:id', deleteProperty)

export default router
