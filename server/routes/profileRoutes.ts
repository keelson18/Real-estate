import { Router } from 'express'
import { getProfile, updateProfile, listUsers } from '../controllers/profileController'

const router = Router()

router.get('/', listUsers)
router.get('/:id', getProfile)
router.patch('/:id', updateProfile)

export default router
