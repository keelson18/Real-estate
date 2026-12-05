import { Router } from 'express'
import {
  getProperties,
  getPropertyById,
  createProperty,
  updateProperty,
  deleteProperty,
} from '../controllers/propertyController'
import { validatePropertyInput, validatePropertyUpdate } from '../middleware/validator'
import { requireAuth, requirePermission, requireAnyPermission } from '../middleware/authMiddleware'
import { rateLimit } from '../middleware/rateLimit'

const router = Router()

const writeLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 120,
  keyPrefix: 'properties:write',
  message: 'Too many listing changes. Please wait and try again.',
})

router.get('/', getProperties)
router.get('/:id', getPropertyById)
router.post(
  '/',
  requireAuth,
  requirePermission('property.create'),
  writeLimiter,
  validatePropertyInput,
  createProperty
)
router.patch(
  '/:id',
  requireAuth,
  requireAnyPermission('property.update.own', 'property.update.any'),
  writeLimiter,
  validatePropertyUpdate,
  updateProperty
)
router.delete(
  '/:id',
  requireAuth,
  requireAnyPermission('property.delete.own', 'property.delete.any'),
  writeLimiter,
  deleteProperty
)

export default router
