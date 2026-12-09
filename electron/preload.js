import { contextBridge } from 'electron'

const electronRuntime = Object.freeze({
  isElectron: true,
  platform: 'windows-desktop',
})

contextBridge.exposeInMainWorld('electronAPI', electronRuntime)
contextBridge.exposeInMainWorld('byomDesktop', electronRuntime)
