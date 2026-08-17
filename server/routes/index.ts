import { Router } from 'express'
import propertyRoutes from './propertyRoutes'
import viewingRoutes from './viewingRoutes'
import messageRoutes from './messageRoutes'
import reviewRoutes from './reviewRoutes'
import favoriteRoutes from './favoriteRoutes'
import profileRoutes from './profileRoutes'
import adminRoutes from './adminRoutes'
import authRoutes from './authRoutes'
import { getArchitectureStatus } from '../controllers/adminController'

const apiRouter = Router()

apiRouter.use('/auth', authRoutes)
apiRouter.use('/properties', propertyRoutes)
apiRouter.use('/viewings', viewingRoutes)
apiRouter.use('/messages', messageRoutes)
apiRouter.use('/reviews', reviewRoutes)
apiRouter.use('/favorites', favoriteRoutes)
apiRouter.use('/profiles', profileRoutes)
apiRouter.use('/admin', adminRoutes)

// Architecture Tier status endpoint
apiRouter.get('/architecture/status', getArchitectureStatus)

// Health check endpoint
apiRouter.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    tier: 'Application / Business Logic Tier',
    version: '2.0.0',
  })
})

export default apiRouter
