import { dataStore } from '../db/dataStore'
import { Actor, ViewingRequest } from '../types'
import { badRequest, forbidden, notFound } from '../utils/AppError'
import { isAdminRole } from '../config/roles'
import { notificationService } from './notificationService'

const ALLOWED_TRANSITIONS: Record<ViewingRequest['status'], ViewingRequest['status'][]> = {
  pending: ['accepted', 'rejected', 'cancelled'],
  accepted: ['completed', 'cancelled'],
  rejected: [],
  cancelled: [],
  completed: [],
}

export class ViewingService {
  async getViewings(userId: string, role: string): Promise<ViewingRequest[]> {
    return dataStore.listViewingRequests(userId, role)
  }

  async createViewing(
    actor: Actor,
    data: { property_id: string; requested_date: string; time_slot?: string; notes?: string }
  ): Promise<ViewingRequest> {
    const property = await dataStore.getPropertyById(data.property_id)
    if (!property) throw notFound('Target property does not exist.', 'PROPERTY_NOT_FOUND')

    if (property.status !== 'available') {
      throw badRequest('This property is not currently available for viewings.', 'PROPERTY_NOT_AVAILABLE')
    }
    if (property.owner_id === actor.id) {
      throw badRequest('You cannot request a viewing for your own listing.', 'OWN_PROPERTY_VIEWING')
    }

    const viewing = await dataStore.createViewingRequest({
      property_id: data.property_id,
      user_id: actor.id,
      status: 'pending',
      requested_date: data.requested_date,
      time_slot: data.time_slot || '14:00',
      notes: data.notes || '',
    })

    const settings = await dataStore.getSettings()
    const inAppSetting = settings.find((s) => s.key === 'in_app_notifications_enabled')?.value
    const legacySetting = settings.find((s) => s.key === 'sms_notifications_enabled')?.value
    const notificationsEnabled = inAppSetting !== undefined ? inAppSetting !== false : legacySetting !== false

    if (notificationsEnabled) {
      await notificationService.recordInApp({
        owner_id: property.owner_id,
        renter_id: actor.id,
        property_id: property.id,
        trigger_type: 'view_request',
        message: `${actor.name || 'A prospective buyer'} requested a viewing for "${property.title}" on ${data.requested_date}.`,
      })
    }

    await dataStore.logAudit({
      actor_id: actor.id,
      actor_email: actor.email,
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
    actor: Actor
  ): Promise<ViewingRequest> {
    const existing = await dataStore.getViewingRequestById(viewingId)
    if (!existing) throw notFound('Viewing request not found.', 'VIEWING_NOT_FOUND')

    const property = await dataStore.getPropertyById(existing.property_id)
    const isOwner = property?.owner_id === actor.id
      || Boolean(actor.agency_id && property?.agency_id && actor.agency_id === property.agency_id)
    const isRequester = existing.user_id === actor.id
    const isAdmin = isAdminRole(actor.role)

    if (!isAdmin && !isOwner && !(isRequester && status === 'cancelled')) {
      throw forbidden('You do not have permission to update this viewing request.', 'FORBIDDEN')
    }

    // Requesters may only cancel; owners decide the outcome of a request.
    if (!isAdmin && !isOwner && status !== 'cancelled') {
      throw forbidden('Only the listing owner can accept, reject or complete a viewing.', 'FORBIDDEN')
    }

    const allowed = ALLOWED_TRANSITIONS[existing.status] || []
    if (!allowed.includes(status)) {
      throw badRequest(
        `Cannot change a viewing from '${existing.status}' to '${status}'.`,
        'INVALID_VIEWING_TRANSITION'
      )
    }

    const updated = await dataStore.updateViewingRequestStatus(viewingId, status)
    if (!updated) throw notFound('Viewing request not found.', 'VIEWING_NOT_FOUND')

    await dataStore.logAudit({
      actor_id: actor.id,
      actor_email: actor.email,
      action: `VIEWING_STATUS_${status.toUpperCase()}`,
      target_type: 'viewing_request',
      target_id: viewingId,
      metadata: { status },
    })

    await notificationService.recordInApp({
      owner_id: existing.user_id,
      renter_id: actor.id,
      property_id: existing.property_id,
      trigger_type: 'view_request',
      message: `Your viewing request was updated to '${status}'.`,
    })

    return updated
  }
}

export const viewingService = new ViewingService()
