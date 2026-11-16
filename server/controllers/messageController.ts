import { Response, NextFunction } from 'express'
import { AuthRequest } from '../middleware/authMiddleware'
import { messageService } from '../services/messageService'
import { dataStore } from '../db/dataStore'
import { badRequest, notFound } from '../utils/AppError'

export async function getMessages(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    // Identity always comes from the verified session
    const userId = req.user!.id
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
    const senderId = req.user!.id
    const senderEmail = req.user!.email
    const senderName = req.user!.name

    const receiverId = String(req.body.receiver_id)
    if (receiverId === senderId) {
      throw badRequest('You cannot send a message to yourself.', 'SELF_MESSAGE')
    }

    const receiver = await dataStore.getProfile(receiverId)
    if (!receiver) {
      throw notFound('The recipient account could not be found.', 'RECEIVER_NOT_FOUND')
    }

    const message = await messageService.sendMessage(senderId, senderEmail, senderName, req.body)
    res.status(201).json({ success: true, data: message })
  } catch (err) {
    next(err)
  }
}

export async function markAsRead(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id
    const senderId = req.body.senderId as string
    if (!senderId || typeof senderId !== 'string') {
      throw badRequest('The sender identifier is required.', 'SENDER_REQUIRED')
    }

    await messageService.markAsRead(userId, senderId)
    res.json({ success: true, message: 'Messages marked as read.' })
  } catch (err) {
    next(err)
  }
}
