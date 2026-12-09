import { contextBridge, ipcRenderer } from 'electron'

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
