import { Response, NextFunction } from 'express'
import { AuthRequest } from '../middleware/authMiddleware'
import { propertyService } from '../services/propertyService'

export async function getProperties(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const {
      status,
      transaction,
      type,
      minPrice,
      maxPrice,
      city,
      q,
      ownerId,
      sortBy,
    } = req.query

    const properties = await propertyService.getProperties({
      status: status ? String(status) : undefined,
      transactionType: transaction ? String(transaction) : undefined,
      propertyType: type ? String(type) : undefined,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      city: city ? String(city) : undefined,
      q: q ? String(q) : undefined,
      ownerId: ownerId ? String(ownerId) : undefined,
      sortBy: sortBy ? String(sortBy) : undefined,
    })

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
    const ownerId = req.user?.id || 'usr-owner-01'
    const ownerEmail = req.user?.email || 'owner@xproperty.com'
    const property = await propertyService.createProperty(ownerId, ownerEmail, req.body)

    res.status(201).json({ success: true, data: property, message: 'Property listing created successfully.' })
  } catch (err) {
    next(err)
  }
}

export async function updateProperty(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string
    const userId = req.user?.id || 'usr-admin-01'
    const userRole = req.user?.role || 'admin'

    const property = await propertyService.updateProperty(id, userId, userRole, req.body)
    res.json({ success: true, data: property, message: 'Property updated successfully.' })
  } catch (err) {
    next(err)
  }
}

export async function deleteProperty(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string
    const userId = req.user?.id || 'usr-admin-01'
    const userRole = req.user?.role || 'admin'

    await propertyService.deleteProperty(id, userId, userRole)
    res.json({ success: true, message: 'Property deleted successfully.' })
  } catch (err) {
    next(err)
  }
}
