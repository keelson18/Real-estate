import { Router } from 'express'
import {
  getProperties,
  getPropertyById,
  createProperty,
  updateProperty,
  deleteProperty,
} from '../controllers/propertyController'
import { validatePropertyInput, validatePropertyUpdate } from '../middleware/validator'
import { requireAuth, requireRole } from '../middleware/authMiddleware'

const router = Router()

router.get('/', getProperties)
router.get('/:id', getPropertyById)
router.post('/', requireAuth, requireRole('owner', 'admin'), validatePropertyInput, createProperty)
router.patch('/:id', requireAuth, requireRole('owner', 'admin'), validatePropertyUpdate, updateProperty)
router.delete('/:id', requireAuth, requireRole('owner', 'admin'), deleteProperty)

export default router
