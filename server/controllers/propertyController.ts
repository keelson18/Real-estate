import { Response, NextFunction } from 'express'
import { AuthRequest } from '../middleware/authMiddleware'
import { propertyService } from '../services/propertyService'
import { Actor } from '../types'

function actorFrom(req: AuthRequest): Actor {
  const user = req.user!
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    agency_id: user.agency_id,
  }
}

function numeric(value: unknown): number | undefined {
  if (value === undefined || value === null || value === '') return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

export async function getProperties(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const {
      status,
      transaction,
      type,
      minPrice,
      maxPrice,
      city,
      region,
      rentalFrequency,
      currency,
      q,
      ownerId,
      sortBy,
      page,
      pageSize,
    } = req.query

    const filters = {
      status: status ? String(status) : undefined,
      transactionType: transaction ? String(transaction) : undefined,
      propertyType: type ? String(type) : undefined,
      minPrice: numeric(minPrice),
      maxPrice: numeric(maxPrice),
      city: city ? String(city) : undefined,
      region: region ? String(region) : undefined,
      rentalFrequency: rentalFrequency ? String(rentalFrequency) : undefined,
      currency: currency ? String(currency) : undefined,
      q: q ? String(q) : undefined,
      ownerId: ownerId ? String(ownerId) : undefined,
      sortBy: sortBy ? String(sortBy) : undefined,
    }

    // Pagination is opt-in so existing clients that omit page parameters keep
    // receiving the full result set during migration.
    if (page !== undefined || pageSize !== undefined) {
      const requestedPage = Math.max(1, Math.floor(numeric(page) || 1))
      const requestedPageSize = Math.min(100, Math.max(1, Math.floor(numeric(pageSize) || 24)))
      const result = await propertyService.getPropertiesPage(filters, {
        page: requestedPage,
        pageSize: requestedPageSize,
      })
      return res.json({
        success: true,
        data: result.items,
        count: result.items.length,
        pagination: {
          page: result.page,
          pageSize: result.pageSize,
          total: result.total,
          totalPages: Math.max(1, Math.ceil(result.total / result.pageSize)),
        },
      })
    }

    const properties = await propertyService.getProperties(filters)
    res.json({ success: true, data: properties, count: properties.length })
  } catch (err) {
    next(err)
  }
}

export async function getPropertyById(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string
    const recordView = req.query.recordView === 'true'
    const property = await propertyService.getPropertyById(id, recordView)

    if (!property) {
      return res.status(404).json({ success: false, error: 'Property not found' })
    }

    res.json({ success: true, data: property })
  } catch (err) {
    next(err)
  }
}

export async function createProperty(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    // Ownership is always taken from the verified session, never from the payload
    const property = await propertyService.createProperty(actorFrom(req), req.body)

    res.status(201).json({ success: true, data: property, message: 'Property listing created successfully.' })
  } catch (err) {
    next(err)
  }
}

export async function updateProperty(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string
    const property = await propertyService.updateProperty(id, actorFrom(req), req.body)
    res.json({ success: true, data: property, message: 'Property updated successfully.' })
  } catch (err) {
    next(err)
  }
}

export async function deleteProperty(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string
    await propertyService.deleteProperty(id, actorFrom(req))
    res.json({ success: true, message: 'Property deleted successfully.' })
  } catch (err) {
    next(err)
  }
}
