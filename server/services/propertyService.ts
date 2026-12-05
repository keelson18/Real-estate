import { dataStore } from '../db/dataStore'
import { Actor, Property } from '../types'
import { forbidden, notFound } from '../utils/AppError'
import { hasPermission, isAdminRole } from '../config/roles'
import { DEFAULT_AREA_UNIT, DEFAULT_CURRENCY } from '../config/referenceData'

const OWNER_EDITABLE_FIELDS: Array<keyof Property> = [
  'title',
  'description',
  'price',
  'transaction_type',
  'property_type',
  'city',
  'area',
  'region',
  'gps_address',
  'latitude',
  'longitude',
  'size',
  'area_unit',
  'rooms',
  'bathrooms',
  'images',
  'amenities',
  'rental_frequency',
  'currency',
  'status',
]

const ADMIN_ONLY_FIELDS: Array<keyof Property> = ['is_verified']

function defaultRentalFrequency(transactionType: Property['transaction_type']): Property['rental_frequency'] {
  if (transactionType === 'short_let') return 'daily'
  if (transactionType === 'rent' || transactionType === 'lease') return 'monthly'
  return undefined
}

export class PropertyService {
  async getProperties(filters: {
    status?: string
    transactionType?: string
    propertyType?: string
    minPrice?: number
    maxPrice?: number
    city?: string
    region?: string
    rentalFrequency?: string
    currency?: string
    q?: string
    ownerId?: string
    sortBy?: string
  }): Promise<Property[]> {
    return dataStore.listProperties(filters)
  }

  /** Paginated search used by the public marketplace API. */
  async getPropertiesPage(
    filters: Parameters<PropertyService['getProperties']>[0],
    pagination: { page: number; pageSize: number }
  ): Promise<{ items: Property[]; total: number; page: number; pageSize: number }> {
    const page = Math.max(1, Math.floor(pagination.page))
    const pageSize = Math.min(100, Math.max(1, Math.floor(pagination.pageSize)))
    const { items, total } = await dataStore.listPropertiesPage(filters, {
      limit: pageSize,
      offset: (page - 1) * pageSize,
    })
    return { items, total, page, pageSize }
  }

  async getPropertyById(id: string, recordView = false): Promise<Property | null> {
    const property = await dataStore.getPropertyById(id)
    if (property && recordView) {
      // View analytics live in property_views / views_count. This is not an
      // administrative action, so it must not masquerade as an audit-log actor.
      await dataStore.incrementPropertyViews(id)
    }
    return property
  }

  private async getImageLimit(): Promise<number> {
    const settings = await dataStore.getSettings()
    const configured = Number(settings.find((s) => s.key === 'max_images_per_listing')?.value)
    if (!Number.isFinite(configured)) return 12
    return Math.min(50, Math.max(1, Math.floor(configured)))
  }

  async createProperty(actor: Actor, data: Partial<Property>): Promise<Property> {
    if (!hasPermission(actor.role, 'property.create')) {
      throw forbidden('You do not have permission to create listings.', 'FORBIDDEN')
    }

    const settings = await dataStore.getSettings()
    const autoVerify = settings.find((s) => s.key === 'auto_verify_listings')?.value === true
    const imageLimit = await this.getImageLimit()

    // Never invent a listing photo. Listings without uploads keep an empty
    // gallery and the UI renders a neutral placeholder instead.
    const images = Array.isArray(data.images)
      ? data.images.filter((image): image is string => typeof image === 'string' && image.trim().length > 0).slice(0, imageLimit)
      : []

    const transactionType = data.transaction_type as Property['transaction_type']

    const property = await dataStore.createProperty({
      title: String(data.title ?? '').trim(),
      description: String(data.description ?? '').trim(),
      price: Number(data.price),
      transaction_type: transactionType,
      property_type: data.property_type as Property['property_type'],
      city: String(data.city ?? '').trim(),
      area: String(data.area ?? '').trim(),
      region: data.region ? String(data.region).trim() : undefined,
      gps_address: data.gps_address ? String(data.gps_address).trim().toUpperCase() : undefined,
      latitude: data.latitude,
      longitude: data.longitude,
      size: data.size,
      area_unit: (data.area_unit as Property['area_unit']) || DEFAULT_AREA_UNIT,
      rooms: data.rooms ?? undefined,
      bathrooms: data.bathrooms ?? undefined,
      amenities: Array.isArray(data.amenities) ? data.amenities.filter(Boolean) : [],
      rental_frequency: (data.rental_frequency as Property['rental_frequency']) || defaultRentalFrequency(transactionType),
      currency: (data.currency as string) || DEFAULT_CURRENCY,
      status: 'available',
      is_verified: autoVerify, // never trusted from the client
      views_count: 0,
      owner_id: actor.id, // never trusted from the client
      agency_id: actor.agency_id,
      images,
    })

    await dataStore.logAudit({
      actor_id: actor.id,
      actor_email: actor.email,
      action: 'PROPERTY_CREATED',
      target_type: 'property',
      target_id: property.id,
      target_label: property.title,
      metadata: { price: property.price, type: property.property_type, transaction: property.transaction_type },
    })

    return property
  }

  private canManageProperty(actor: Actor, property: Property): boolean {
    if (isAdminRole(actor.role) && hasPermission(actor.role, 'property.update.any')) return true
    if (property.owner_id === actor.id) return true
    if (actor.agency_id && property.agency_id && actor.agency_id === property.agency_id) return true
    return false
  }

  async updateProperty(
    propertyId: string,
    actor: Actor,
    updates: Partial<Property>
  ): Promise<Property> {
    const existing = await dataStore.getPropertyById(propertyId)
    if (!existing) {
      throw notFound('Property not found.', 'PROPERTY_NOT_FOUND')
    }

    if (!this.canManageProperty(actor, existing)) {
      throw forbidden('You do not have permission to modify this property.')
    }

    // Whitelist mutable fields so ownership, verification and counters cannot be forged
    const sanitized: Partial<Property> = {}
    for (const field of OWNER_EDITABLE_FIELDS) {
      if (updates[field] !== undefined) {
        ;(sanitized as Record<string, unknown>)[field] = updates[field]
      }
    }
    if (isAdminRole(actor.role) && hasPermission(actor.role, 'property.moderate')) {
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
    if (sanitized.gps_address) {
      sanitized.gps_address = String(sanitized.gps_address).trim().toUpperCase()
    }
    if (sanitized.currency) {
      sanitized.currency = String(sanitized.currency).toUpperCase()
    }

    const updated = await dataStore.updateProperty(propertyId, sanitized)
    if (!updated) throw notFound('Failed to update property.', 'PROPERTY_NOT_FOUND')

    await dataStore.logAudit({
      actor_id: actor.id,
      actor_email: actor.email,
      action: 'PROPERTY_UPDATED',
      target_type: 'property',
      target_id: propertyId,
      target_label: updated.title,
      metadata: sanitized,
    })

    return updated
  }

  async deleteProperty(propertyId: string, actor: Actor): Promise<boolean> {
    const existing = await dataStore.getPropertyById(propertyId)
    if (!existing) {
      throw notFound('Property not found.', 'PROPERTY_NOT_FOUND')
    }

    const canDeleteAsAdmin = isAdminRole(actor.role) && hasPermission(actor.role, 'property.delete.any')
    if (!canDeleteAsAdmin && !this.canManageProperty(actor, existing)) {
      throw forbidden('You do not have permission to delete this property.')
    }

    const deleted = await dataStore.deleteProperty(propertyId)

    await dataStore.logAudit({
      actor_id: actor.id,
      actor_email: actor.email,
      action: 'PROPERTY_DELETED',
      target_type: 'property',
      target_id: propertyId,
      target_label: existing.title,
    })

    return deleted
  }
}

export const propertyService = new PropertyService()
