import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

// Prevent unhandled WebSocket / Realtime rejections from breaking the user experience
window.addEventListener('unhandledrejection', (event) => {
  const reason = event?.reason?.message || String(event?.reason || '')
  if (
    reason.includes('WebSocket') ||
    reason.includes('closed without opened') ||
    reason.includes('realtime') ||
    reason.includes('Failed to fetch')
  ) {
    console.warn('[Network Resiliency Notice] Handled background connection event:', reason)
    event.preventDefault()
  }
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

