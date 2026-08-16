import { Router } from 'express'
import {
  getMessages,
  sendMessage,
  markAsRead,
} from '../controllers/messageController'
import { validateMessageInput } from '../middleware/validator'

const router = Router()

router.get('/', getMessages)
router.post('/', validateMessageInput, sendMessage)
router.post('/mark-read', markAsRead)

export default router
