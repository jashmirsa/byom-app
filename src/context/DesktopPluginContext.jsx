import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { isDesktopPluginHost, listDesktopPlugins, syncDesktopPlugins } from '../lib/desktopPlugins'
import { logError } from '../lib/sync'
import { useAuth } from './AuthContext'

const DesktopPluginContext = createContext(null)

// Installed desktop plugins are synced from the server on login and whenever an admin toggles one.
export function DesktopPluginProvider({ children }) {
  const { currentUser } = useAuth()
  const userId = currentUser?.id ?? null
  const [installed, setInstalled] = useState([])
  const [syncing, setSyncing] = useState(false)
  const isDesktop = isDesktopPluginHost()

  const refresh = useCallback(async () => {
    if (!isDesktop || !userId) return
    setSyncing(true)
    try {
      setInstalled(await syncDesktopPlugins())
    } catch (error) {
      logError('desktop plugin sync failed', error)
      setInstalled(await listDesktopPlugins().catch(() => []))
    } finally {
      setSyncing(false)
    }
  }, [isDesktop, userId])

  useEffect(() => {
    if (!isDesktop || !userId) return undefined
    // Show what is already installed on this device while the server sync runs.
    listDesktopPlugins().then((cached) => setInstalled(Array.isArray(cached) ? cached : [])).catch(() => {})
    refresh()

    const channel = supabase
      .channel('plugins')
      .on('broadcast', { event: 'plugin:enabled' }, () => refresh())
      .on('broadcast', { event: 'plugin:disabled' }, () => refresh())
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [isDesktop, userId, refresh])

  // Plugins from a previous session are hidden until the new user's sync completes.
  const visibleInstalled = isDesktop && userId ? installed : []

  const value = useMemo(
    () => ({ installed: visibleInstalled, syncing, refresh, isDesktop }),
    [visibleInstalled, syncing, refresh, isDesktop],
  )

  return <DesktopPluginContext.Provider value={value}>{children}</DesktopPluginContext.Provider>
}

export function useDesktopPlugins() {
  const context = useContext(DesktopPluginContext)
  if (!context) throw new Error('useDesktopPlugins must be used within DesktopPluginProvider')
  return context
}
