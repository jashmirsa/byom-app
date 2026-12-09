import { contextBridge } from 'electron'

contextBridge.exposeInMainWorld('byomDesktop', Object.freeze({
  platform: 'windows-desktop',
}))
