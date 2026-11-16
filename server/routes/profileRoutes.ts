import { Router } from 'express'
import { getProfile, updateProfile, listUsers } from '../controllers/profileController'
import { requireAuth, requireRole, requireSelfOrRole } from '../middleware/authMiddleware'
import { validateProfileUpdate } from '../middleware/validator'

const router = Router()

// Directory listing is restricted to administrators
router.get('/', requireAuth, requireRole('admin'), listUsers)
router.get('/:id', requireAuth, requireSelfOrRole('id', 'admin'), getProfile)
router.patch(
  '/:id',
  requireAuth,
  requireSelfOrRole('id', 'admin'),
  validateProfileUpdate,
  updateProfile
)

export default router
