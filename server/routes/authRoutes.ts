import { Router } from 'express'
import { getMe, login } from '../controllers/authController'
import { requireAuth } from '../middleware/authMiddleware'
import { rateLimit } from '../middleware/rateLimit'

const router = Router()

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyPrefix: 'auth:login',
  message: 'Too many sign-in attempts. Please wait 15 minutes and try again.',
})

// Supabase Auth owns sign-in, sign-up, email verification and password recovery.
// This API route only resolves the authenticated user's server-side profile.
if (process.env.NODE_ENV === 'test') {
  // The test adapter uses fixture credentials; production authentication is Supabase-only.
  router.post('/login', loginLimiter, login)
}
router.get('/me', requireAuth, getMe)

export default router
