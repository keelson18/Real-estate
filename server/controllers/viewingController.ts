import { Response, NextFunction } from 'express'
import { AuthRequest } from '../middleware/authMiddleware'
import { viewingService } from '../services/viewingService'

export async function getViewings(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.id || (req.query.userId as string) || 'usr-buyer-01'
    const role = req.user?.role || (req.query.role as string) || 'buyer'

    const viewings = await viewingService.getViewings(userId, role)
    res.json({ success: true, data: viewings })
  } catch (err) {
    next(err)
  }
}

export async function createViewing(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.id || req.body.user_id || 'usr-buyer-01'
    const userEmail = req.user?.email || 'buyer@example.com'
    const userName = req.user?.name || req.body.user_name || 'Buyer'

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
    const userId = req.user?.id || 'usr-owner-01'
    const userRole = req.user?.role || 'owner'

    const updated = await viewingService.updateViewingStatus(id, status, userId, userRole)
    res.json({ success: true, data: updated, message: `Viewing request marked as ${status}.` })
  } catch (err) {
    next(err)
  }
}
