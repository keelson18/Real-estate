const {app, BrowserWindow} = require('electron');
const path = require('path');

function createWindow() {
    const win = new BrowserWindow({
        width: 800,
        height: 600,
        fullscreen: false,
        webPreferences: {
            nodeIntegration: true
        }
    });
    // win.loadFile(path.join(__dirname, './index.html'));
    win.loadURL('http://localhost:3000');
    // win.webContents.openDevTools();
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
}); 



