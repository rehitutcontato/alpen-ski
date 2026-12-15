const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, ipcMain, Menu, session, shell } = require('electron');

// Keep hardware WebGL acceleration active across Windows GPU drivers
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-webgl');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let mainWindow = null;

function resolveEntryHtml() {
  const bundled = path.join(__dirname, 'renderer', 'index.html');
  if (fs.existsSync(bundled)) {
    return bundled;
  }
  const fallback = path.join(__dirname, '..', 'game-web', 'dist', 'index.html');
  if (fs.existsSync(fallback)) {
    return fallback;
  }
  return bundled;
}

function createWindow() {
  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    title: 'ALPEN — Parvus Originals',
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    backgroundColor: '#07090D',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    }
  });

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      event.preventDefault();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setFullScreen(!mainWindow.isFullScreen());
      }
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  const entryHtml = resolveEntryHtml();
  mainWindow.loadFile(entryHtml);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    session.defaultSession.webRequest.onBeforeSendHeaders(
      { urls: ['https://*.youtube.com/*', 'https://*.youtube-nocookie.com/*'] },
      (details, callback) => {
        const headers = { ...details.requestHeaders };
        if (!headers.Referer) {
          headers.Referer = 'https://alpen-ski.vercel.app/';
        }
        callback({ requestHeaders: headers });
      }
    );

    ipcMain.handle('alpen:toggle-fullscreen', () => {
      if (!mainWindow || mainWindow.isDestroyed()) return false;
      const next = !mainWindow.isFullScreen();
      mainWindow.setFullScreen(next);
      return next;
    });

    ipcMain.handle('alpen:is-fullscreen', () => {
      if (!mainWindow || mainWindow.isDestroyed()) return false;
      return mainWindow.isFullScreen();
    });

    ipcMain.handle('alpen:quit', () => {
      app.quit();
    });

    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
