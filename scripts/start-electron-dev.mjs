import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tsxCli = require.resolve('tsx/cli')
const electronCli = require.resolve('electron/cli.js')
const healthUrl = 'http://127.0.0.1:3000/api/health'

async function isServerReady() {
  try {
    const response = await fetch(healthUrl, { signal: AbortSignal.timeout(1000) })
    return response.ok
  } catch (_) {
    return false
  }
}

let server
let serverExit
let electron
let stopping = false

function stopProcesses() {
  if (stopping) return
  stopping = true
  electron?.kill()
  if (server && server.exitCode === null) {
    if (process.platform === 'win32') {
      spawn('taskkill', ['/PID', String(server.pid), '/T', '/F'], { stdio: 'ignore' })
    } else {
      try { process.kill(-server.pid, 'SIGTERM') } catch (_) {}
    }
  }
}

process.once('SIGINT', stopProcesses)
process.once('SIGTERM', stopProcesses)

if (!(await isServerReady())) {
  server = spawn(process.execPath, [tsxCli, 'server.ts'], {
    cwd: projectRoot,
    env: process.env,
    stdio: 'inherit',
    detached: process.platform !== 'win32',
  })
  server.once('exit', (code, signal) => { serverExit = { code, signal } })

  let ready = false
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (serverExit) break
    if (await isServerReady()) {
      ready = true
      break
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }

  if (!ready) {
    stopProcesses()
    throw new Error(serverExit
      ? `The development server exited before it became ready (${serverExit.signal || serverExit.code}).`
      : 'The development server did not become ready within 60 seconds.')
  }
}

electron = spawn(process.execPath, [electronCli, '.'], {
  cwd: projectRoot,
  env: process.env,
  stdio: 'inherit',
})

const electronExitCode = await new Promise((resolve, reject) => {
  electron.once('error', reject)
  electron.once('exit', (code, signal) => resolve(signal ? 1 : (code ?? 1)))
})

stopProcesses()
process.exitCode = electronExitCode
