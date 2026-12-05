import { Response, NextFunction } from 'express'
import { AuthRequest } from '../middleware/authMiddleware'
import { viewingService } from '../services/viewingService'
import { badRequest } from '../utils/AppError'
import { Actor } from '../types'

function actorFrom(req: AuthRequest): Actor {
  const user = req.user!
  return { id: user.id, email: user.email, role: user.role, name: user.name, agency_id: user.agency_id }
}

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
    const actor = actorFrom(req)

    if (req.body.user_id !== undefined && req.body.user_id !== actor.id) {
      throw badRequest('Viewing requests can only be created for your own account.', 'IDENTITY_MISMATCH')
    }

    const viewing = await viewingService.createViewing(actor, req.body)
    res.status(201).json({ success: true, data: viewing, message: 'Viewing request submitted successfully.' })
  } catch (err) {
    next(err)
  }
}

export async function updateViewingStatus(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string
    const { status } = req.body

    const updated = await viewingService.updateViewingStatus(id, status, actorFrom(req))
    res.json({ success: true, data: updated, message: `Viewing request marked as ${status}.` })
  } catch (err) {
    next(err)
  }
}
