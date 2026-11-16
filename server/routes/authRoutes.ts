import { Router } from 'express'
import {
  sendOtp,
  verifyOtp,
  finalizeRegistration,
  login,
  getMe,
  resetPassword,
  changeEmail,
  changePassword,
} from '../controllers/authController'
import { requireAuth } from '../middleware/authMiddleware'
import { rateLimit } from '../middleware/rateLimit'

const router = Router()

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyPrefix: 'auth:login',
  message: 'Too many sign-in attempts. Please wait 15 minutes and try again.',
})

const otpSendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyPrefix: 'auth:send-otp',
  message: 'Too many verification codes requested. Please wait before requesting another code.',
})

const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyPrefix: 'auth:verify-otp',
  message: 'Too many verification attempts. Please request a new code later.',
})

const passwordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyPrefix: 'auth:password',
  message: 'Too many password operations. Please wait before trying again.',
})

router.post('/login', loginLimiter, login)
router.get('/me', requireAuth, getMe)
router.post('/send-otp', otpSendLimiter, sendOtp)
router.post('/verify-otp', otpVerifyLimiter, verifyOtp)
router.post('/finalize-registration', otpVerifyLimiter, finalizeRegistration)
router.post('/reset-password', passwordLimiter, resetPassword)
router.post('/change-email', requireAuth, changeEmail)
router.post('/change-password', requireAuth, passwordLimiter, changePassword)

export default router
