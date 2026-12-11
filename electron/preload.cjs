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

// Only sync and list are exposed. Plugin code never reaches ipcRenderer or Node APIs.
const byomPlugins = Object.freeze({
  sync: (entries) => ipcRenderer.invoke('plugins:sync', entries),
  list: () => ipcRenderer.invoke('plugins:list'),
})

contextBridge.exposeInMainWorld('byomPlugins', byomPlugins)
