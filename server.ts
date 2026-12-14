import express from 'express'
import path from 'path'
import dotenv from 'dotenv'
import { createServer as createViteServer } from 'vite'
import { createApp } from './server/app'
import { checkSupabaseReachability, validateSupabaseServerConfig } from './server/db/supabaseClient'

dotenv.config()

const PORT = Number(process.env.PORT) || 3000

async function startServer() {
  validateSupabaseServerConfig()
  const supabaseReachable = await checkSupabaseReachability()
  if (!supabaseReachable) {
    console.warn('Supabase is currently unreachable; starting the server in degraded mode.')
  }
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
    console.log(`Running on http://127.0.0.1:${PORT}`)

    // Track remote database availability for diagnostics.
    const reachabilityTimer = setInterval(() => {
      checkSupabaseReachability().catch(() => {})
    }, 5 * 60 * 1000)
    reachabilityTimer.unref?.()
  })
}

startServer().catch((error: unknown) => {
  console.error('Failed to start server:', error)
  process.exitCode = 1
})
