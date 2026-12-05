const { app, BrowserWindow, dialog, shell } = require('electron')
const fs = require('node:fs')
const path = require('node:path')

const DEV_SERVER_URL = 'http://127.0.0.1:3000'

function getStartUrl() {
  if (!app.isPackaged) {
    return process.env.ELECTRON_START_URL || DEV_SERVER_URL
  }

  const configPath = path.join(app.getAppPath(), 'desktop.config.json')
  let appUrl
  try {
    appUrl = JSON.parse(fs.readFileSync(configPath, 'utf8')).appUrl
  } catch (error) {
    throw new Error(`Could not read desktop configuration at ${configPath}: ${error.message}`)
  }

  let parsedUrl
  try {
    parsedUrl = new URL(appUrl)
  } catch (_) {
    throw new Error('The packaged app URL is missing or invalid. Set VITE_DESKTOP_URL and rebuild the installer.')
  }

  if (parsedUrl.protocol !== 'https:' || !parsedUrl.hostname || parsedUrl.username || parsedUrl.password) {
    throw new Error('The packaged app URL must be a hosted HTTPS URL without embedded credentials. Set VITE_DESKTOP_URL and rebuild the installer.')
  }

  return parsedUrl.href
}

function openExternalUrl(value) {
  try {
    const parsedUrl = new URL(value)
    if (parsedUrl.protocol === 'https:') {
      shell.openExternal(parsedUrl.href)
    }
  } catch (_) {
    // Reject malformed navigation targets.
  }
}

async function createWindow() {
  let startUrl
  try {
    startUrl = getStartUrl()
  } catch (error) {
    dialog.showErrorBox('XProperty desktop setup required', error.message)
    app.quit()
    return
  }

  const trustedOrigin = new URL(startUrl).origin
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#fafafa',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  })

  win.once('ready-to-show', () => win.show())
  win.webContents.on('will-navigate', (event, navigationUrl) => {
    try {
      if (new URL(navigationUrl).origin === trustedOrigin) return
    } catch (_) {}
    event.preventDefault()
    openExternalUrl(navigationUrl)
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      if (new URL(url).origin === trustedOrigin) {
        win.loadURL(url)
        return { action: 'deny' }
      }
    } catch (_) {}
    openExternalUrl(url)
    return { action: 'deny' }
  })

  try {
    await win.loadURL(startUrl)
  } catch (error) {
    dialog.showErrorBox('XProperty could not load', `Could not open ${startUrl}.\n\n${error.message}`)
    win.close()
  }
}

app.whenReady().then(createWindow)

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
