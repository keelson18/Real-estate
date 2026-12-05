import express from 'express'
import cors from 'cors'
import type { CorsOptions } from 'cors'
import apiRouter from './routes'
import { authMiddleware } from './middleware/authMiddleware'
import { errorHandler, notFoundHandler } from './middleware/errorHandler'
import { securityHeaders } from './middleware/securityHeaders'

function resolveCorsOptions(): CorsOptions {
  const configured = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  // The browser app is served from this origin, so cross-origin access should
  // require an explicit allow-list (for example, a separately hosted mobile UI).
  if (configured.length === 0) return { origin: false }
  return { origin: configured, credentials: false }
}

/**
 * Builds the Express application (logic tier only, no frontend serving).
 * Kept separate from the process entry point so integration tests can mount it.
 */
export function createApp() {
  const app = express()

  app.disable('x-powered-by')
  app.set('trust proxy', process.env.TRUST_PROXY === 'true')

  // 1. Core middleware
  app.use(securityHeaders)
  app.use(cors(resolveCorsOptions()))
  app.use(express.json({ limit: '15mb' }))
  app.use(express.urlencoded({ extended: true, limit: '15mb' }))
  app.use(authMiddleware)

  // 2. API routes
  app.use('/api', apiRouter)

  // 3. Unknown API routes return JSON instead of falling through to the SPA shell
  app.use('/api', notFoundHandler)

  // 4. Centralized error handling
  app.use(errorHandler)

  return app
}
