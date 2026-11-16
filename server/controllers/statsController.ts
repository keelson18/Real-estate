import { Request, Response, NextFunction } from 'express'
import { dataStore } from '../db/dataStore'

/**
 * Public, non-sensitive marketplace aggregates for marketing surfaces.
 * Administrative metrics remain behind /api/admin/stats.
 */
export async function getPublicStats(req: Request, res: Response, next: NextFunction) {
  try {
    const [properties, profiles] = await Promise.all([
      dataStore.listProperties({}),
      dataStore.listProfiles(),
    ])

    const activeListings = properties.filter((p) => p.status === 'available').length
    const verifiedListings = properties.filter((p) => p.is_verified).length
    const closedDeals = properties.filter((p) => p.status === 'sold' || p.status === 'rented').length
    const cities = new Set(properties.map((p) => p.city.toLowerCase()).filter(Boolean))

    res.json({
      success: true,
      data: {
        totalProperties: properties.length,
        activeListings,
        verifiedListings,
        closedDeals,
        citiesAvailable: cities.size,
        totalUsers: profiles.length,
      },
      timestamp: new Date().toISOString(),
    })
  } catch (err) {
    next(err)
  }
}
