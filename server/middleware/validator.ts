import { Request, Response, NextFunction } from 'express'

export function validatePropertyInput(req: Request, res: Response, next: NextFunction) {
  const { title, price, transaction_type, property_type, city } = req.body

  if (!title || typeof title !== 'string' || title.trim().length < 3) {
    return res.status(400).json({ success: false, error: 'Title is required and must be at least 3 characters long.' })
  }
  if (price === undefined || typeof price !== 'number' || price < 0) {
    return res.status(400).json({ success: false, error: 'A valid positive price is required.' })
  }
  if (!['sale', 'rent'].includes(transaction_type)) {
    return res.status(400).json({ success: false, error: 'Transaction type must be either "sale" or "rent".' })
  }
  if (!['house', 'apartment', 'office', 'shop', 'land'].includes(property_type)) {
    return res.status(400).json({ success: false, error: 'Invalid property type specified.' })
  }
  if (!city || typeof city !== 'string' || city.trim().length < 2) {
    return res.status(400).json({ success: false, error: 'Valid city is required.' })
  }

  next()
}

export function validateViewingInput(req: Request, res: Response, next: NextFunction) {
  const { property_id, requested_date } = req.body
  if (!property_id) {
    return res.status(400).json({ success: false, error: 'Property ID is required for booking a viewing.' })
  }
  if (!requested_date) {
    return res.status(400).json({ success: false, error: 'Requested viewing date is required.' })
  }
  next()
}

export function validateMessageInput(req: Request, res: Response, next: NextFunction) {
  const { receiver_id, content } = req.body
  if (!receiver_id) {
    return res.status(400).json({ success: false, error: 'Receiver ID is required.' })
  }
  if (!content || typeof content !== 'string' || !content.trim()) {
    return res.status(400).json({ success: false, error: 'Message content cannot be empty.' })
  }
  next()
}

export function validateReviewInput(req: Request, res: Response, next: NextFunction) {
  const { seller_id, rating, comment } = req.body
  if (!seller_id) {
    return res.status(400).json({ success: false, error: 'Seller ID is required.' })
  }
  if (typeof rating !== 'number' || rating < 1 || rating > 5) {
    return res.status(400).json({ success: false, error: 'Rating must be a number between 1 and 5.' })
  }
  if (!comment || typeof comment !== 'string' || comment.trim().length < 5) {
    return res.status(400).json({ success: false, error: 'Review comment must be at least 5 characters long.' })
  }
  next()
}
