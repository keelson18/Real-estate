import { dataStore } from '../db/dataStore'
import { ViewingRequest } from '../types'
import { forbidden, notFound } from '../utils/AppError'

export class ViewingService {
  async getViewings(userId: string, role: string): Promise<ViewingRequest[]> {
    return dataStore.listViewingRequests(userId, role)
  }

  async createViewing(
    userId: string,
    userEmail: string,
    userName: string,
    data: { property_id: string; requested_date: string; time_slot?: string; notes?: string }
  ): Promise<ViewingRequest> {
    const property = await dataStore.getPropertyById(data.property_id)
    if (!property) throw new Error('Target property does not exist.')

    const viewing = await dataStore.createViewingRequest({
      property_id: data.property_id,
      user_id: userId,
      status: 'pending',
      requested_date: data.requested_date,
      time_slot: data.time_slot || '14:00',
      notes: data.notes || '',
    })

    // Trigger Notification for the property owner when SMS notifications are enabled
    const settings = await dataStore.getSettings()
    const smsEnabled = settings.find((s) => s.key === 'sms_notifications_enabled')?.value !== false

    if (smsEnabled) {
      await dataStore.logNotification({
        owner_id: property.owner_id,
        renter_id: userId,
        property_id: property.id,
        trigger_type: 'view_request',
        channel: 'sms',
        message: `${userName} has requested an in-person viewing for "${property.title}" on ${data.requested_date}.`,
        status: 'sent',
      })
    }

    await dataStore.logAudit({
      actor_id: userId,
      actor_email: userEmail,
      action: 'VIEWING_REQUESTED',
      target_type: 'viewing_request',
      target_id: viewing.id,
      target_label: property.title,
    })

    return viewing
  }

  async updateViewingStatus(
    viewingId: string,
    status: ViewingRequest['status'],
    userId: string,
    userRole: string
  ): Promise<ViewingRequest> {
    const existing = await dataStore.getViewingRequestById(viewingId)
    if (!existing) throw notFound('Viewing request not found.', 'VIEWING_NOT_FOUND')

    if (userRole !== 'admin') {
      const property = await dataStore.getPropertyById(existing.property_id)
      const isPropertyOwner = property?.owner_id === userId
      const isRequester = existing.user_id === userId

      // Property owners manage incoming requests; requesters may only cancel their own
      if (!isPropertyOwner && !(isRequester && status === 'cancelled')) {
        throw forbidden('You do not have permission to update this viewing request.', 'FORBIDDEN')
      }
    }

    const updated = await dataStore.updateViewingRequestStatus(viewingId, status)
    if (!updated) throw notFound('Viewing request not found.', 'VIEWING_NOT_FOUND')

    await dataStore.logAudit({
      actor_id: userId,
      actor_email: 'user',
      action: `VIEWING_STATUS_${status.toUpperCase()}`,
      target_type: 'viewing_request',
      target_id: viewingId,
      metadata: { status },
    })

    return updated
  }
}

export const viewingService = new ViewingService()
