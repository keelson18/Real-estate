import { dataStore } from '../db/dataStore'
import { Property } from '../types'
import { forbidden, notFound } from '../utils/AppError'

const OWNER_EDITABLE_FIELDS: Array<keyof Property> = [
  'title',
  'description',
  'price',
  'transaction_type',
  'property_type',
  'city',
  'area',
  'size',
  'rooms',
  'images',
  'status',
]

const ADMIN_ONLY_FIELDS: Array<keyof Property> = ['is_verified']

export class PropertyService {
  async getProperties(filters: {
    status?: string
    transactionType?: string
    propertyType?: string
    minPrice?: number
    maxPrice?: number
    city?: string
    q?: string
    ownerId?: string
    sortBy?: string
  }): Promise<Property[]> {
    return dataStore.listProperties(filters)
  }

  async getPropertyById(id: string, recordView = false): Promise<Property | null> {
    const property = await dataStore.getPropertyById(id)
    if (property && recordView) {
      await dataStore.incrementPropertyViews(id)
      await dataStore.logAudit({
        actor_id: 'system',
        actor_email: 'analytics@xproperty.com',
        action: 'PROPERTY_VIEW_RECORDED',
        target_type: 'property',
        target_id: id,
        target_label: property.title,
      })
    }
    return property
  }

  private async getImageLimit(): Promise<number> {
    const settings = await dataStore.getSettings()
    const configured = Number(settings.find((s) => s.key === 'max_images_per_listing')?.value)
    if (!Number.isFinite(configured)) return 12
    return Math.min(50, Math.max(1, Math.floor(configured)))
  }

  async createProperty(
    ownerId: string,
    ownerEmail: string,
    data: Partial<Property>
  ): Promise<Property> {
    const settings = await dataStore.getSettings()
    const autoVerify = settings.find((s) => s.key === 'auto_verify_listings')?.value === true
    const imageLimit = await this.getImageLimit()

    const requestedImages = Array.isArray(data.images) ? data.images.filter(Boolean) : []
    const images = requestedImages.length > 0
      ? requestedImages.slice(0, imageLimit)
      : ['https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80']

    const property = await dataStore.createProperty({
      title: String(data.title ?? '').trim(),
      description: String(data.description ?? '').trim(),
      price: Number(data.price),
      transaction_type: data.transaction_type as Property['transaction_type'],
      property_type: data.property_type as Property['property_type'],
      city: String(data.city ?? '').trim(),
      area: String(data.area ?? '').trim(),
      size: data.size,
      rooms: data.rooms ?? undefined,
      status: 'available',
      is_verified: autoVerify, // never trusted from the client
      views_count: 0,
      owner_id: ownerId, // never trusted from the client
      images,
    })

    await dataStore.logAudit({
      actor_id: ownerId,
      actor_email: ownerEmail,
      action: 'PROPERTY_CREATED',
      target_type: 'property',
      target_id: property.id,
      target_label: property.title,
      metadata: { price: property.price, type: property.property_type, transaction: property.transaction_type },
    })

    return property
  }

  async updateProperty(
    propertyId: string,
    userId: string,
    userRole: string,
    updates: Partial<Property>
  ): Promise<Property> {
    const existing = await dataStore.getPropertyById(propertyId)
    if (!existing) {
      throw notFound('Property not found.', 'PROPERTY_NOT_FOUND')
    }

    if (userRole !== 'admin' && existing.owner_id !== userId) {
      throw forbidden('You do not have permission to modify this property.')
    }

    // Whitelist mutable fields so ownership, verification and counters cannot be forged
    const sanitized: Partial<Property> = {}
    for (const field of OWNER_EDITABLE_FIELDS) {
      if (updates[field] !== undefined) {
        ;(sanitized as Record<string, unknown>)[field] = updates[field]
      }
    }
    if (userRole === 'admin') {
      for (const field of ADMIN_ONLY_FIELDS) {
        if (updates[field] !== undefined) {
          ;(sanitized as Record<string, unknown>)[field] = updates[field]
        }
      }
    }

    if (Object.keys(sanitized).length === 0) {
      throw forbidden('No editable fields were supplied.', 'NO_EDITABLE_FIELDS')
    }

    if (Array.isArray(sanitized.images)) {
      const imageLimit = await this.getImageLimit()
      sanitized.images = sanitized.images.filter(Boolean).slice(0, imageLimit)
    }

    const updated = await dataStore.updateProperty(propertyId, sanitized)
    if (!updated) throw notFound('Failed to update property.', 'PROPERTY_NOT_FOUND')

    await dataStore.logAudit({
      actor_id: userId,
      actor_email: userRole === 'admin' ? 'admin@xproperty.com' : 'owner',
      action: 'PROPERTY_UPDATED',
      target_type: 'property',
      target_id: propertyId,
      target_label: updated.title,
      metadata: sanitized,
    })

    return updated
  }

  async deleteProperty(propertyId: string, userId: string, userRole: string): Promise<boolean> {
    const existing = await dataStore.getPropertyById(propertyId)
    if (!existing) {
      throw notFound('Property not found.', 'PROPERTY_NOT_FOUND')
    }

    if (userRole !== 'admin' && existing.owner_id !== userId) {
      throw forbidden('You do not have permission to delete this property.')
    }

    const deleted = await dataStore.deleteProperty(propertyId)

    await dataStore.logAudit({
      actor_id: userId,
      actor_email: 'actor',
      action: 'PROPERTY_DELETED',
      target_type: 'property',
      target_id: propertyId,
      target_label: existing.title,
    })

    return deleted
  }
}

export const propertyService = new PropertyService()
