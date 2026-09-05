import { Router } from 'express'
import { sendOtp, verifyOtp, finalizeRegistration, login, getMe } from '../controllers/authController'
import { requireAuth } from '../middleware/authMiddleware'

const router = Router()

router.post('/login', login)
router.get('/me', requireAuth, getMe)
router.post('/send-otp', sendOtp)
router.post('/verify-otp', verifyOtp)
router.post('/finalize-registration', finalizeRegistration)

export default router
