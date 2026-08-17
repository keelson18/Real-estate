import { Router } from 'express'
import { sendOtp, verifyOtp, finalizeRegistration } from '../controllers/authController'

const router = Router()

router.post('/send-otp', sendOtp)
router.post('/verify-otp', verifyOtp)
router.post('/finalize-registration', finalizeRegistration)

export default router
