import { Request, Response, NextFunction } from 'express'
import { AuthRequest } from './authMiddleware'
import {
  AREA_UNITS,
  CURRENCIES,
  PROPERTY_STATUSES,
  PROPERTY_TYPES,
  RENTAL_FREQUENCIES,
  TRANSACTION_TYPES,
  isValidGhanaPostGps,
} from '../config/referenceData'
import { USER_ROLES } from '../config/roles'

const VIEWING_STATUSES = ['pending', 'accepted', 'rejected', 'completed', 'cancelled']

const GPS_MESSAGE = 'GhanaPost GPS address must match the format GA-184-6204.'

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isCoordinate(value: unknown, min: number, max: number): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}

function validateOptionalGps(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null
  if (typeof value !== 'string' || !isValidGhanaPostGps(value)) return GPS_MESSAGE
  return null
}

function validateStringArray(value: unknown, field: string, maxItems = 50, maxLength = 80): string | null {
  if (!Array.isArray(value)) return `${field} must be a list.`
  if (value.length > maxItems) return `${field} cannot contain more than ${maxItems} entries.`
  if (value.some((entry) => typeof entry !== 'string' || entry.trim().length === 0 || entry.length > maxLength)) {
    return `${field} must be a list of non-empty text values.`
  }
  return null
}

/**
 * Shared validation for the Ghana-first property fields. Returns an error
 * message or null. Only fields present in the payload are validated so the same
 * helper can serve full creates and partial updates.
 */
function validateGhanaPropertyFields(body: Record<string, unknown>): string | null {
  if (body.region !== undefined && (typeof body.region !== 'string' || body.region.trim().length < 2)) {
    return 'Region must be a text value of at least 2 characters.'
  }
  const gpsError = validateOptionalGps(body.gps_address)
  if (gpsError) return gpsError

  if (body.latitude !== undefined && body.latitude !== null && !isCoordinate(body.latitude, -90, 90)) {
    return 'Latitude must be a number between -90 and 90.'
  }
  if (body.longitude !== undefined && body.longitude !== null && !isCoordinate(body.longitude, -180, 180)) {
    return 'Longitude must be a number between -180 and 180.'
  }
  if (body.rental_frequency !== undefined && body.rental_frequency !== null && !RENTAL_FREQUENCIES.includes(body.rental_frequency as never)) {
    return `Rental frequency must be one of: ${RENTAL_FREQUENCIES.join(', ')}.`
  }
  if (body.currency !== undefined && body.currency !== null) {
    if (typeof body.currency !== 'string' || !CURRENCIES.includes(body.currency.toUpperCase() as never)) {
      return `Currency must be one of: ${CURRENCIES.join(', ')}.`
    }
  }
  if (body.area_unit !== undefined && body.area_unit !== null && !AREA_UNITS.includes(body.area_unit as never)) {
    return `Area unit must be one of: ${AREA_UNITS.join(', ')}.`
  }
  if (body.amenities !== undefined) {
    const amenitiesError = validateStringArray(body.amenities, 'Amenities')
    if (amenitiesError) return amenitiesError
  }
  if (body.bathrooms !== undefined && body.bathrooms !== null) {
    if (!Number.isInteger(body.bathrooms) || (body.bathrooms as number) < 0 || (body.bathrooms as number) > 50) {
      return 'Bathrooms must be a non-negative whole number.'
    }
  }
  return null
}

export function validatePropertyInput(req: Request, res: Response, next: NextFunction) {
  const body = isPlainObject(req.body) ? req.body : {}
  const { title, price, transaction_type, property_type, city, area, description, size, rooms, images } = body

  if (!title || typeof title !== 'string' || title.trim().length < 3) {
    return res.status(400).json({ success: false, error: 'Title is required and must be at least 3 characters long.' })
  }
  if (price === undefined || typeof price !== 'number' || !Number.isFinite(price) || price < 0) {
    return res.status(400).json({ success: false, error: 'A valid positive price is required.' })
  }
  if (!TRANSACTION_TYPES.includes(transaction_type as never)) {
    return res.status(400).json({ success: false, error: `Transaction type must be one of: ${TRANSACTION_TYPES.join(', ')}.` })
  }
  if (!PROPERTY_TYPES.includes(property_type as never)) {
    return res.status(400).json({ success: false, error: `Property type must be one of: ${PROPERTY_TYPES.join(', ')}.` })
  }
  if (!city || typeof city !== 'string' || city.trim().length < 2) {
    return res.status(400).json({ success: false, error: 'Valid city is required.' })
  }
  if (area !== undefined && typeof area !== 'string') {
    return res.status(400).json({ success: false, error: 'Area must be a text value.' })
  }
  if (description !== undefined && typeof description !== 'string') {
    return res.status(400).json({ success: false, error: 'Description must be a text value.' })
  }
  if (size !== undefined && size !== null && (typeof size !== 'number' || !Number.isFinite(size) || size < 0)) {
    return res.status(400).json({ success: false, error: 'Size must be a positive number.' })
  }
  if (rooms !== undefined && rooms !== null && (typeof rooms !== 'number' || !Number.isInteger(rooms) || rooms < 0)) {
    return res.status(400).json({ success: false, error: 'Rooms must be a non-negative whole number.' })
  }
  if (images !== undefined && (!Array.isArray(images) || images.some((i: unknown) => typeof i !== 'string'))) {
    return res.status(400).json({ success: false, error: 'Images must be a list of image references.' })
  }
  if (Array.isArray(images) && images.length > 50) {
    return res.status(400).json({ success: false, error: 'A listing cannot contain more than 50 images.' })
  }

  const ghanaFieldError = validateGhanaPropertyFields(body)
  if (ghanaFieldError) {
    return res.status(400).json({ success: false, error: ghanaFieldError })
  }

  next()
}

/**
 * Validates only the fields present in a partial update. Server-managed fields
 * (ownership, verification, counters) are stripped by the controller/service.
 */
export function validatePropertyUpdate(req: Request, res: Response, next: NextFunction) {
  const body = isPlainObject(req.body) ? req.body : {}

  if (body.title !== undefined && (typeof body.title !== 'string' || body.title.trim().length < 3)) {
    return res.status(400).json({ success: false, error: 'Title must be at least 3 characters long.' })
  }
  if (body.price !== undefined && (typeof body.price !== 'number' || !Number.isFinite(body.price) || body.price < 0)) {
    return res.status(400).json({ success: false, error: 'Price must be a positive number.' })
  }
  if (body.transaction_type !== undefined && !TRANSACTION_TYPES.includes(body.transaction_type as never)) {
    return res.status(400).json({ success: false, error: `Transaction type must be one of: ${TRANSACTION_TYPES.join(', ')}.` })
  }
  if (body.property_type !== undefined && !PROPERTY_TYPES.includes(body.property_type as never)) {
    return res.status(400).json({ success: false, error: `Property type must be one of: ${PROPERTY_TYPES.join(', ')}.` })
  }
  if (body.status !== undefined && !PROPERTY_STATUSES.includes(body.status as never)) {
    return res.status(400).json({ success: false, error: `Invalid property status. Allowed: ${PROPERTY_STATUSES.join(', ')}.` })
  }
  if (body.city !== undefined && (typeof body.city !== 'string' || body.city.trim().length < 2)) {
    return res.status(400).json({ success: false, error: 'Valid city is required.' })
  }
  if (body.size !== undefined && body.size !== null && (typeof body.size !== 'number' || !Number.isFinite(body.size) || body.size < 0)) {
    return res.status(400).json({ success: false, error: 'Size must be a positive number.' })
  }
  if (body.rooms !== undefined && body.rooms !== null && (typeof body.rooms !== 'number' || !Number.isInteger(body.rooms) || body.rooms < 0)) {
    return res.status(400).json({ success: false, error: 'Rooms must be a non-negative whole number.' })
  }
  if (body.images !== undefined && (!Array.isArray(body.images) || body.images.some((i: unknown) => typeof i !== 'string'))) {
    return res.status(400).json({ success: false, error: 'Images must be a list of image references.' })
  }
  if (Array.isArray(body.images) && body.images.length > 50) {
    return res.status(400).json({ success: false, error: 'A listing cannot contain more than 50 images.' })
  }

  const ghanaFieldError = validateGhanaPropertyFields(body)
  if (ghanaFieldError) {
    return res.status(400).json({ success: false, error: ghanaFieldError })
  }

  next()
}

export function validateViewingInput(req: Request, res: Response, next: NextFunction) {
  const { property_id, requested_date } = req.body
  if (!property_id || typeof property_id !== 'string') {
    return res.status(400).json({ success: false, error: 'Property ID is required for booking a viewing.' })
  }
  if (!requested_date || typeof requested_date !== 'string') {
    return res.status(400).json({ success: false, error: 'Requested viewing date is required.' })
  }
  if (Number.isNaN(Date.parse(requested_date))) {
    return res.status(400).json({ success: false, error: 'Requested viewing date must be a valid date.' })
  }
  next()
}

export function validateViewingStatusInput(req: Request, res: Response, next: NextFunction) {
  const { status } = req.body
  if (!VIEWING_STATUSES.includes(status)) {
    return res.status(400).json({
      success: false,
      error: `Status must be one of: ${VIEWING_STATUSES.join(', ')}.`,
    })
  }
  next()
}

export function validateMessageInput(req: Request, res: Response, next: NextFunction) {
  const { receiver_id, content } = req.body
  if (!receiver_id || typeof receiver_id !== 'string') {
    return res.status(400).json({ success: false, error: 'Receiver ID is required.' })
  }
  if (!content || typeof content !== 'string' || !content.trim()) {
    return res.status(400).json({ success: false, error: 'Message content cannot be empty.' })
  }
  if (content.length > 5000) {
    return res.status(400).json({ success: false, error: 'Message content cannot exceed 5000 characters.' })
  }
  next()
}

export function validateReviewInput(req: Request, res: Response, next: NextFunction) {
  const { comment } = req.body
  const sellerId = req.body.seller_id ?? req.body.reviewee_id
  const rating = req.body.rating

  if (!sellerId || typeof sellerId !== 'string') {
    return res.status(400).json({ success: false, error: 'Seller ID is required.' })
  }
  if (typeof rating !== 'number' || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ success: false, error: 'Rating must be a whole number between 1 and 5.' })
  }
  if (!comment || typeof comment !== 'string' || comment.trim().length < 5) {
    return res.status(400).json({ success: false, error: 'Review comment must be at least 5 characters long.' })
  }
  if (comment.length > 2000) {
    return res.status(400).json({ success: false, error: 'Review comment cannot exceed 2000 characters.' })
  }
  next()
}

const SELF_EDITABLE_PROFILE_FIELDS = [
  'name',
  'phone',
  'location',
  'region',
  'gps_address',
  'whatsapp',
  'dob',
  'gender',
  'notification_pref',
  'avatar_url',
] as const

const ADMIN_ONLY_PROFILE_FIELDS = ['is_active', 'is_verified', 'email_verified', 'verification_status', 'agency_id'] as const

/**
 * Profile updates are whitelisted. Account status and verification flags are
 * administrator-only. Role changes are deliberately not accepted here: they
 * must use the dedicated role-management endpoint so privilege-escalation
 * rules (super-admin protection, last-admin protection) are enforced.
 */
export function validateProfileUpdate(req: AuthRequest, res: Response, next: NextFunction) {
  const body = req.body ?? {}
  const isAdmin = req.user?.role === 'admin' || req.user?.role === 'super_admin'

  if (body.role !== undefined) {
    return res.status(403).json({
      success: false,
      error: 'Roles cannot be changed through profile updates. Use the administrator role-management endpoint.',
      code: 'ROLE_CHANGE_REQUIRES_ADMIN_ENDPOINT',
    })
  }
  if (body.email !== undefined) {
    return res.status(403).json({
      success: false,
      error: 'Email changes must use the Supabase Auth email-change verification flow.',
      code: 'EMAIL_CHANGE_REQUIRES_VERIFICATION',
    })
  }

  if (!isAdmin) {
    const attempted = [...ADMIN_ONLY_PROFILE_FIELDS].filter((field) => body[field] !== undefined)
    if (attempted.length > 0) {
      return res.status(403).json({
        success: false,
        error: `These fields cannot be changed directly: ${attempted.join(', ')}.`,
        code: 'FORBIDDEN',
      })
    }
  }

  const allowed = isAdmin
    ? [...SELF_EDITABLE_PROFILE_FIELDS, ...ADMIN_ONLY_PROFILE_FIELDS]
    : [...SELF_EDITABLE_PROFILE_FIELDS]

  const sanitized: Record<string, unknown> = {}
  for (const key of allowed) {
    if (body[key] !== undefined) sanitized[key] = body[key]
  }

  if (sanitized.name !== undefined && (typeof sanitized.name !== 'string' || sanitized.name.trim().length < 2)) {
    return res.status(400).json({ success: false, error: 'Name must be at least 2 characters long.' })
  }
  if (sanitized.is_active !== undefined && typeof sanitized.is_active !== 'boolean') {
    return res.status(400).json({ success: false, error: 'is_active must be a boolean.' })
  }
  if (sanitized.phone !== undefined && typeof sanitized.phone !== 'string') {
    return res.status(400).json({ success: false, error: 'Phone must be a text value.' })
  }
  if (sanitized.verification_status !== undefined && !['unverified', 'pending', 'verified', 'rejected'].includes(String(sanitized.verification_status))) {
    return res.status(400).json({ success: false, error: 'verification_status must be unverified, pending, verified or rejected.' })
  }
  const gpsError = validateOptionalGps(sanitized.gps_address)
  if (gpsError) {
    return res.status(400).json({ success: false, error: gpsError })
  }

  req.body = sanitized
  next()
}

export { USER_ROLES }
