const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('alpenDesktop', {
  isDesktop: true,
  platform: process.platform,
  toggleFullscreen: () => ipcRenderer.invoke('alpen:toggle-fullscreen'),
  isFullscreen: () => ipcRenderer.invoke('alpen:is-fullscreen'),
  quit: () => ipcRenderer.invoke('alpen:quit'),
});
