import { dataStore } from '../db/dataStore'
import { Message } from '../types'
import { notificationService } from './notificationService'

export class MessageService {
  async getMessages(userId: string, otherUserId?: string, propertyId?: string): Promise<Message[]> {
    return dataStore.listMessages(userId, otherUserId, propertyId)
  }

  async sendMessage(
    senderId: string,
    senderEmail: string,
    senderName: string,
    data: { receiver_id: string; property_id?: string; content: string }
  ): Promise<Message> {
    const msg = await dataStore.sendMessage({
      sender_id: senderId,
      receiver_id: data.receiver_id,
      property_id: data.property_id,
      content: data.content,
    })

    // Record an in-app notification for the recipient. This is not marked as
    // "sent" because no external provider has accepted a delivery.
    await notificationService.recordInApp({
      owner_id: data.receiver_id,
      renter_id: senderId,
      property_id: data.property_id,
      trigger_type: 'message',
      message: `New message from ${senderName}: "${data.content.substring(0, 60)}"`,
    })

    await dataStore.logAudit({
      actor_id: senderId,
      actor_email: senderEmail,
      action: 'MESSAGE_SENT',
      target_type: 'message',
      target_id: msg.id,
      metadata: { receiver_id: data.receiver_id, property_id: data.property_id },
    })

    return msg
  }

  async markAsRead(userId: string, senderId: string): Promise<void> {
    await dataStore.markMessagesAsRead(userId, senderId)
  }
}

export const messageService = new MessageService()
