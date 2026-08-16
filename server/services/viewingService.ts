import { dataStore } from '../db/dataStore'
import { ViewingRequest } from '../types'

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

    // Trigger Notification for the property owner
    await dataStore.logNotification({
      owner_id: property.owner_id,
      renter_id: userId,
      property_id: property.id,
      trigger_type: 'view_request',
      channel: 'sms',
      message: `${userName} has requested an in-person viewing for "${property.title}" on ${data.requested_date}.`,
      status: 'sent',
    })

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
    const updated = await dataStore.updateViewingRequestStatus(viewingId, status)
    if (!updated) throw new Error('Viewing request not found.')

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
