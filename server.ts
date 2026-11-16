import express from 'express'
import path from 'path'
import dotenv from 'dotenv'
import { createServer as createViteServer } from 'vite'
import { createApp } from './server/app'
import { supabaseMigrationService } from './server/services/supabaseMigrationService'
import { checkSupabaseReachability } from './server/db/supabaseClient'

dotenv.config()

const PORT = Number(process.env.PORT) || 3000

async function startServer() {
  const app = createApp()

  // Vite / Presentation Tier static server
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
    console.log(`Running on http://0.0.0.0:${PORT}`)

    // Automatic Database Connection & Migration Sync
    supabaseMigrationService.getStatus().then(async (status) => {
      if (status.connected) {
        console.log(`Connected to Supabase PostgreSQL at ${status.url}`)
        try {
          const res = await supabaseMigrationService.migrateAll()
          console.log(`Auto-migration complete. Succeeded: ${res.totalSucceeded}/${res.totalAttempted} records.`)
        } catch (mErr) {
          console.warn(`Migration sync notice:`, mErr)
        }
      } else {
        console.log(`Operating on persistent data store tier with full CRUD, real-world schemas, and seed records.`)
      }
    }).catch((err) => {
      console.warn(`Startup status check notice:`, err)
    })

    // Track remote database availability so the data tier can use Supabase when reachable
    checkSupabaseReachability().catch(() => {})
    const reachabilityTimer = setInterval(() => {
      checkSupabaseReachability().catch(() => {})
    }, 5 * 60 * 1000)
    reachabilityTimer.unref?.()
  })
}

startServer()
