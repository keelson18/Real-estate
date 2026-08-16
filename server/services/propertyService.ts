import { dataStore } from '../db/dataStore'
import { Property } from '../types'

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

  async createProperty(
    ownerId: string,
    ownerEmail: string,
    data: Omit<Property, 'id' | 'created_at' | 'owner_id'>
  ): Promise<Property> {
    const settings = await dataStore.getSettings()
    const autoVerify = settings.find((s) => s.key === 'auto_verify_listings')?.value === true

    const property = await dataStore.createProperty({
      ...data,
      owner_id: ownerId,
      is_verified: autoVerify,
      status: 'available',
      images: data.images && data.images.length > 0 ? data.images : [
        'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80'
      ],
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
      throw new Error('Property not found.')
    }

    if (userRole !== 'admin' && existing.owner_id !== userId) {
      throw new Error('Unauthorized: You do not have permission to modify this property.')
    }

    const updated = await dataStore.updateProperty(propertyId, updates)
    if (!updated) throw new Error('Failed to update property.')

    await dataStore.logAudit({
      actor_id: userId,
      actor_email: userRole === 'admin' ? 'admin@xproperty.com' : 'owner',
      action: 'PROPERTY_UPDATED',
      target_type: 'property',
      target_id: propertyId,
      target_label: updated.title,
      metadata: updates,
    })

    return updated
  }

  async deleteProperty(propertyId: string, userId: string, userRole: string): Promise<boolean> {
    const existing = await dataStore.getPropertyById(propertyId)
    if (!existing) {
      throw new Error('Property not found.')
    }

    if (userRole !== 'admin' && existing.owner_id !== userId) {
      throw new Error('Unauthorized: You do not have permission to delete this property.')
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
