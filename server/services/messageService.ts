import { dataStore } from '../db/dataStore'
import { Message } from '../types'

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

    // Log notification for recipient
    await dataStore.logNotification({
      owner_id: data.receiver_id,
      renter_id: senderId,
      property_id: data.property_id,
      trigger_type: 'message',
      channel: 'email',
      message: `You have received a new message from ${senderName}: "${data.content.substring(0, 60)}..."`,
      status: 'sent',
    })

    return msg
  }

  async markAsRead(userId: string, senderId: string): Promise<void> {
    await dataStore.markMessagesAsRead(userId, senderId)
  }
}

export const messageService = new MessageService()
