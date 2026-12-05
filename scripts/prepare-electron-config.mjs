import 'dotenv/config'
import { writeFile } from 'node:fs/promises'

const configuredUrl = process.env.VITE_DESKTOP_URL?.trim()
if (!configuredUrl) {
  throw new Error('Set VITE_DESKTOP_URL in .env to the public HTTPS URL of the deployed XProperty web app before building the desktop installer.')
}

let appUrl
try {
  appUrl = new URL(configuredUrl)
} catch (_) {
  throw new Error('VITE_DESKTOP_URL must be a valid HTTPS URL.')
}

if (appUrl.protocol !== 'https:' || !appUrl.hostname || appUrl.username || appUrl.password) {
  throw new Error('VITE_DESKTOP_URL must be a public HTTPS URL without embedded credentials.')
}

if (appUrl.hostname === 'localhost' || appUrl.hostname === '127.0.0.1' || appUrl.hostname.endsWith('.supabase.co')) {
  throw new Error('VITE_DESKTOP_URL must point to the hosted XProperty web app, not localhost or the Supabase API.')
}

appUrl.hash = ''
const config = { appUrl: appUrl.href }
await writeFile(new URL('../desktop.config.json', import.meta.url), `${JSON.stringify(config, null, 2)}\n`, 'utf8')
console.log(`Electron will load the hosted app at ${appUrl.origin}`)
