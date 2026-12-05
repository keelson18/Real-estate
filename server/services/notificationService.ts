import { dataStore } from '../db/dataStore'
import { NotificationLog } from '../types'

export interface NotificationIntent {
  owner_id: string
  renter_id: string
  property_id?: string
  trigger_type: NotificationLog['trigger_type']
  message: string
}

/**
 * Records notification intent for the in-app notification feed.
 *
 * The platform does not claim that an SMS, WhatsApp or email was delivered
 * unless a provider actually accepted it. Until a provider is configured the
 * entry is stored as `queued` with the `in_app` channel, which is truthful and
 * lets the recipient see it in the application. Email delivery can be added by
 * calling emailService and recording the real provider result.
 */
export class NotificationService {
  async recordInApp(intent: NotificationIntent): Promise<NotificationLog> {
    return dataStore.logNotification({
      ...intent,
      channel: 'in_app',
      status: 'queued',
      provider: 'in_app',
    })
  }

  async recordDeliveryFailure(intent: NotificationIntent, error: string): Promise<NotificationLog> {
    return dataStore.logNotification({
      ...intent,
      channel: 'email',
      status: 'failed',
      provider: 'email',
      error,
    })
  }
}

export const notificationService = new NotificationService()
