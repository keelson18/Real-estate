import express from 'express'
import path from 'path'
import cors from 'cors'
import dotenv from 'dotenv'
import { createServer as createViteServer } from 'vite'
import apiRouter from './server/routes'
import { authMiddleware } from './server/middleware/authMiddleware'
import { errorHandler } from './server/middleware/errorHandler'
import { supabaseMigrationService } from './server/services/supabaseMigrationService'

dotenv.config()

async function startServer() {
  const app = express()
  const PORT = 3000

  // 1. Core middleware
  app.use(cors())
  app.use(express.json({ limit: '15mb' }))
  app.use(express.urlencoded({ extended: true, limit: '15mb' }))
  app.use(authMiddleware)

  // 2. Application Logic Tier Routes
  app.use('/api', apiRouter)

  // 3. Centralized error handling for Logic Tier
  app.use(errorHandler)

  // 4. Vite / Presentation Tier static server
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    })
    app.use(vite.middlewares)
  } else {
    const distPath = path.join(process.cwd(), 'dist')
    app.use(express.static(distPath))
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'))
    })
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Tier 2: Business Logic Server] Running on http://0.0.0.0:${PORT}`)
    console.log(`[3-Tier Architecture] Ready: Presentation Tier (React) -> Logic Tier (Express API) -> Data Tier (Supabase/DataStore)`)

    // Automatic Database Connection & Migration Sync
    supabaseMigrationService.getStatus().then(async (status) => {
      if (status.connected) {
        console.log(`[Tier 3: Database] Connected to Supabase PostgreSQL at ${status.url}`)
        try {
          const res = await supabaseMigrationService.migrateAll()
          console.log(`[Tier 3: Database] Auto-migration complete. Succeeded: ${res.totalSucceeded}/${res.totalAttempted} records.`)
        } catch (mErr) {
          console.warn(`[Tier 3: Database] Migration sync notice:`, mErr)
        }
      } else {
        console.log(`[Tier 3: Database] Operating on persistent data store tier with full CRUD, real-world schemas, and seed records.`)
      }
    }).catch((err) => {
      console.warn(`[Tier 3: Database] Startup status check notice:`, err)
    })
  })
}

startServer()
