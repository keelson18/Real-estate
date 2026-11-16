import { Response, NextFunction } from 'express'
import { AuthRequest } from '../middleware/authMiddleware'
import { viewingService } from '../services/viewingService'
import { badRequest } from '../utils/AppError'

export async function getViewings(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    // Identity and role are derived from the session; query overrides are ignored
    const userId = req.user!.id
    const role = req.user!.role

    const viewings = await viewingService.getViewings(userId, role)
    res.json({ success: true, data: viewings })
  } catch (err) {
    next(err)
  }
}

export async function createViewing(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id
    const userEmail = req.user!.email
    const userName = req.user!.name

    if (req.body.user_id !== undefined && req.body.user_id !== userId) {
      throw badRequest('Viewing requests can only be created for your own account.', 'IDENTITY_MISMATCH')
    }

    const viewing = await viewingService.createViewing(userId, userEmail, userName, req.body)
    res.status(201).json({ success: true, data: viewing, message: 'Viewing request submitted successfully.' })
  } catch (err) {
    next(err)
  }
}

export async function updateViewingStatus(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string
    const { status } = req.body
    const userId = req.user!.id
    const userRole = req.user!.role

    const updated = await viewingService.updateViewingStatus(id, status, userId, userRole)
    res.json({ success: true, data: updated, message: `Viewing request marked as ${status}.` })
  } catch (err) {
    next(err)
  }
}
