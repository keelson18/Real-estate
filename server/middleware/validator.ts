import { Request, Response, NextFunction } from 'express'
import { AuthRequest } from './authMiddleware'

const PROPERTY_TYPES = ['house', 'apartment', 'office', 'shop', 'land']
const TRANSACTION_TYPES = ['sale', 'rent']
const PROPERTY_STATUSES = ['available', 'pending', 'sold', 'rented']
const VIEWING_STATUSES = ['pending', 'accepted', 'rejected', 'completed', 'cancelled']

export function validatePropertyInput(req: Request, res: Response, next: NextFunction) {
  const { title, price, transaction_type, property_type, city, area, description, size, rooms, images } = req.body

  if (!title || typeof title !== 'string' || title.trim().length < 3) {
    return res.status(400).json({ success: false, error: 'Title is required and must be at least 3 characters long.' })
  }
  if (price === undefined || typeof price !== 'number' || !Number.isFinite(price) || price < 0) {
    return res.status(400).json({ success: false, error: 'A valid positive price is required.' })
  }
  if (!TRANSACTION_TYPES.includes(transaction_type)) {
    return res.status(400).json({ success: false, error: 'Transaction type must be either "sale" or "rent".' })
  }
  if (!PROPERTY_TYPES.includes(property_type)) {
    return res.status(400).json({ success: false, error: 'Invalid property type specified.' })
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
  if (rooms !== undefined && rooms !== null && (!Number.isInteger(rooms) || rooms < 0)) {
    return res.status(400).json({ success: false, error: 'Rooms must be a non-negative whole number.' })
  }
  if (images !== undefined && (!Array.isArray(images) || images.some((i: unknown) => typeof i !== 'string'))) {
    return res.status(400).json({ success: false, error: 'Images must be a list of image references.' })
  }

  next()
}

/**
 * Validates only the fields present in a partial update. Server-managed fields
 * (ownership, verification, counters) are stripped by the controller/service.
 */
export function validatePropertyUpdate(req: Request, res: Response, next: NextFunction) {
  const body = req.body ?? {}

  if (body.title !== undefined && (typeof body.title !== 'string' || body.title.trim().length < 3)) {
    return res.status(400).json({ success: false, error: 'Title must be at least 3 characters long.' })
  }
  if (body.price !== undefined && (typeof body.price !== 'number' || !Number.isFinite(body.price) || body.price < 0)) {
    return res.status(400).json({ success: false, error: 'Price must be a positive number.' })
  }
  if (body.transaction_type !== undefined && !TRANSACTION_TYPES.includes(body.transaction_type)) {
    return res.status(400).json({ success: false, error: 'Transaction type must be either "sale" or "rent".' })
  }
  if (body.property_type !== undefined && !PROPERTY_TYPES.includes(body.property_type)) {
    return res.status(400).json({ success: false, error: 'Invalid property type specified.' })
  }
  if (body.status !== undefined && !PROPERTY_STATUSES.includes(body.status)) {
    return res.status(400).json({ success: false, error: 'Invalid property status specified.' })
  }
  if (body.city !== undefined && (typeof body.city !== 'string' || body.city.trim().length < 2)) {
    return res.status(400).json({ success: false, error: 'Valid city is required.' })
  }
  if (body.size !== undefined && body.size !== null && (typeof body.size !== 'number' || !Number.isFinite(body.size) || body.size < 0)) {
    return res.status(400).json({ success: false, error: 'Size must be a positive number.' })
  }
  if (body.rooms !== undefined && body.rooms !== null && (!Number.isInteger(body.rooms) || body.rooms < 0)) {
    return res.status(400).json({ success: false, error: 'Rooms must be a non-negative whole number.' })
  }
  if (body.images !== undefined && (!Array.isArray(body.images) || body.images.some((i: unknown) => typeof i !== 'string'))) {
    return res.status(400).json({ success: false, error: 'Images must be a list of image references.' })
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
  'dob',
  'gender',
  'notification_pref',
  'avatar_url',
] as const

const ADMIN_ONLY_PROFILE_FIELDS = ['role', 'is_active', 'is_verified', 'email_verified'] as const

/**
 * Profile updates are whitelisted. Role, account status and verification flags
 * are administrator-only, and email changes must go through OTP verification.
 */
export function validateProfileUpdate(req: AuthRequest, res: Response, next: NextFunction) {
  const body = req.body ?? {}
  const isAdmin = req.user?.role === 'admin'

  if (!isAdmin) {
    const attempted = [...ADMIN_ONLY_PROFILE_FIELDS, 'email'].filter((field) => body[field] !== undefined)
    if (attempted.length > 0) {
      return res.status(403).json({
        success: false,
        error: `These fields cannot be changed directly: ${attempted.join(', ')}. ${
          body.email !== undefined ? 'Use the email change verification flow instead.' : ''
        }`.trim(),
      })
    }
  }

  const allowed = isAdmin
    ? [...SELF_EDITABLE_PROFILE_FIELDS, ...ADMIN_ONLY_PROFILE_FIELDS, 'email']
    : [...SELF_EDITABLE_PROFILE_FIELDS]

  const sanitized: Record<string, unknown> = {}
  for (const key of allowed) {
    if (body[key] !== undefined) sanitized[key] = body[key]
  }

  if (sanitized.name !== undefined && (typeof sanitized.name !== 'string' || sanitized.name.trim().length < 2)) {
    return res.status(400).json({ success: false, error: 'Name must be at least 2 characters long.' })
  }
  if (sanitized.role !== undefined && !['buyer', 'owner', 'admin'].includes(String(sanitized.role))) {
    return res.status(400).json({ success: false, error: 'Role must be buyer, owner or admin.' })
  }
  if (sanitized.is_active !== undefined && typeof sanitized.is_active !== 'boolean') {
    return res.status(400).json({ success: false, error: 'is_active must be a boolean.' })
  }
  if (sanitized.phone !== undefined && typeof sanitized.phone !== 'string') {
    return res.status(400).json({ success: false, error: 'Phone must be a text value.' })
  }

  req.body = sanitized
  next()
}
