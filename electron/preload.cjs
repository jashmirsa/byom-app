// CommonJS on purpose: sandboxed preload scripts cannot use ESM import syntax.
const { contextBridge, ipcRenderer } = require('electron')

const electronRuntime = Object.freeze({
  isElectron: true,
  platform: 'windows-desktop',
  git: Object.freeze({
    getStatus: () => ipcRenderer.invoke('git:get-status'),
    selectRepository: () => ipcRenderer.invoke('git:choose-repository'),
    pull: () => ipcRenderer.invoke('git:pull'),
    pushLive: (commitMessage) => ipcRenderer.invoke('git:push-live', commitMessage),
    onLog: (callback) => {
      if (typeof callback !== 'function') return () => {}
      const listener = (_event, entry) => callback(entry)
      ipcRenderer.on('git:log', listener)
      return () => ipcRenderer.removeListener('git:log', listener)
    },
  }),
})

contextBridge.exposeInMainWorld('electronAPI', electronRuntime)
contextBridge.exposeInMainWorld('byomDesktop', electronRuntime)

const byomSocial = Object.freeze({
  openUrl: (url) => ipcRenderer.invoke('social-view:open', url),
  updateBounds: (bounds) => ipcRenderer.send('social-view:bounds', bounds),
  goBack: () => ipcRenderer.send('social-view:nav', 'back'),
  goForward: () => ipcRenderer.send('social-view:nav', 'forward'),
  reload: () => ipcRenderer.send('social-view:nav', 'reload'),
  hide: () => ipcRenderer.send('social-view:hide'),
  onNavigated: (callback) => {
    if (typeof callback !== 'function') return () => {}
    const listener = (_event, state) => callback(state)
    ipcRenderer.on('social-view:navigated', listener)
    return () => ipcRenderer.removeListener('social-view:navigated', listener)
  },
})

contextBridge.exposeInMainWorld('byomSocial', byomSocial)

// Only the narrow methods below are exposed. Plugin code never reaches ipcRenderer or Node APIs.
const byomPlugins = Object.freeze({
  sync: (entries) => ipcRenderer.invoke('plugins:sync', entries),
  list: () => ipcRenderer.invoke('plugins:list'),
  install: (payload) => ipcRenderer.invoke('plugins:install', payload),
  djStudio: Object.freeze({
    listUsbDrives: () => ipcRenderer.invoke('dj-studio:list-usb-drives'),
    onUsbChanged: (callback) => {
      if (typeof callback !== 'function') return () => {}
      const listener = (_event, drives) => callback(drives)
      ipcRenderer.on('dj-studio:usb-changed', listener)
      return () => ipcRenderer.removeListener('dj-studio:usb-changed', listener)
    },
    pickAndScanFolder: () => ipcRenderer.invoke('dj-studio:pick-and-scan-folder'),
    readTrack: (id) => ipcRenderer.invoke('dj-studio:read-track', id),
    saveRender: (payload) => ipcRenderer.invoke('dj-studio:save-render', payload),
    exportCopyTrack: (payload) => ipcRenderer.invoke('dj-studio:export-copy-track', payload),
    exportWriteLibrary: (payload) => ipcRenderer.invoke('dj-studio:export-write-library', payload),
    loadLibrary: () => ipcRenderer.invoke('dj-studio:load-library'),
    saveLibrary: (payload) => ipcRenderer.invoke('dj-studio:save-library', payload),
  }),
})

contextBridge.exposeInMainWorld('byomPlugins', byomPlugins)
