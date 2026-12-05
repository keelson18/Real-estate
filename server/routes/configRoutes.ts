import { Router } from 'express'
import { getReferenceData } from '../config/referenceData'
import { USER_ROLES, SELF_SIGNUP_ROLES } from '../config/roles'

const router = Router()

/** Public, cache-friendly reference data for the marketplace UI. */
router.get('/reference', (_req, res) => {
  res.json({
    success: true,
    data: {
      ...getReferenceData(),
      roles: USER_ROLES,
      selfSignupRoles: SELF_SIGNUP_ROLES,
    },
  })
})

export default router
