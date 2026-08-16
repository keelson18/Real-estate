import { Response, NextFunction } from 'express'
import { AuthRequest } from '../middleware/authMiddleware'
import { messageService } from '../services/messageService'

export async function getMessages(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.id || (req.query.userId as string) || 'usr-buyer-01'
    const otherUserId = req.query.otherUserId as string | undefined
    const propertyId = req.query.propertyId as string | undefined

    const messages = await messageService.getMessages(userId, otherUserId, propertyId)
    res.json({ success: true, data: messages })
  } catch (err) {
    next(err)
  }
}

export async function sendMessage(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const senderId = req.user?.id || req.body.sender_id || 'usr-buyer-01'
    const senderEmail = req.user?.email || 'buyer@example.com'
    const senderName = req.user?.name || req.body.sender_name || 'Buyer'

    const message = await messageService.sendMessage(senderId, senderEmail, senderName, req.body)
    res.status(201).json({ success: true, data: message })
  } catch (err) {
    next(err)
  }
}

export async function markAsRead(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.id || (req.body.userId as string) || 'usr-owner-01'
    const senderId = req.body.senderId as string

    await messageService.markAsRead(userId, senderId)
    res.json({ success: true, message: 'Messages marked as read.' })
  } catch (err) {
    next(err)
  }
}
