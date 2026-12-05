import { Router } from 'express'
import propertyRoutes from './propertyRoutes'
import viewingRoutes from './viewingRoutes'
import messageRoutes from './messageRoutes'
import reviewRoutes from './reviewRoutes'
import favoriteRoutes from './favoriteRoutes'
import profileRoutes from './profileRoutes'
import adminRoutes from './adminRoutes'
import authRoutes from './authRoutes'
import configRoutes from './configRoutes'
import { getPublicStats } from '../controllers/statsController'

const apiRouter = Router()

apiRouter.use('/auth', authRoutes)
apiRouter.use('/properties', propertyRoutes)
apiRouter.use('/viewings', viewingRoutes)
apiRouter.use('/messages', messageRoutes)
apiRouter.use('/reviews', reviewRoutes)
apiRouter.use('/favorites', favoriteRoutes)
apiRouter.use('/profiles', profileRoutes)
apiRouter.use('/admin', adminRoutes)
apiRouter.use('/config', configRoutes)

// Public marketplace aggregates
apiRouter.get('/stats/public', getPublicStats)

// Health check endpoint
apiRouter.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    version: '2.0.0',
  })
})

export default apiRouter
