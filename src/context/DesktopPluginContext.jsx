import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { isDesktopPluginHost, listDesktopPlugins, syncDesktopPlugins } from '../lib/desktopPlugins'
import { fetchMyPluginLicenses } from '../lib/plugins'
import { logError } from '../lib/sync'
import { useAuth } from './AuthContext'

const DesktopPluginContext = createContext(null)

// Installed desktop plugins are synced from the server on login and whenever an admin toggles one.
export function DesktopPluginProvider({ children }) {
  const { currentUser } = useAuth()
  const userId = currentUser?.id ?? null
  const [installed, setInstalled] = useState([])
  const [licenses, setLicenses] = useState([])
  const [licensesLoaded, setLicensesLoaded] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const isDesktop = isDesktopPluginHost()

  // Licenses decide which plugins the user owns. They are loaded on web and desktop alike.
  const refreshLicenses = useCallback(async () => {
    if (!userId) {
      setLicenses([])
      setLicensesLoaded(true)
      return []
    }
    try {
      const rows = await fetchMyPluginLicenses()
      const list = Array.isArray(rows) ? rows : []
      setLicenses(list)
      return list
    } catch (error) {
      logError('plugin license load failed', error)
      return []
    } finally {
      setLicensesLoaded(true)
    }
  }, [userId])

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
    refreshLicenses()
  }, [refreshLicenses])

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

  // Slugs of plugins with an active license for this user.
  const ownedSlugs = useMemo(() => new Set(
    licenses
      .filter((row) => row?.license?.status === 'active')
      .map((row) => row?.plugin?.slug ?? row?.plugin?.id)
      .filter(Boolean),
  ), [licenses])

  // Plugins from a previous session are hidden until the new user's sync completes.
  // Installed plugins only appear in the sidebar once the user owns an active license for them.
  const visibleInstalled = useMemo(
    () => (isDesktop && userId ? installed.filter((plugin) => ownedSlugs.has(plugin.slug)) : []),
    [installed, isDesktop, userId, ownedSlugs],
  )

  const value = useMemo(
    () => ({
      installed: visibleInstalled,
      syncing,
      refresh,
      isDesktop,
      licenses,
      licensesLoaded,
      ownedSlugs,
      refreshLicenses,
    }),
    [visibleInstalled, syncing, refresh, isDesktop, licenses, licensesLoaded, ownedSlugs, refreshLicenses],
  )

  return <DesktopPluginContext.Provider value={value}>{children}</DesktopPluginContext.Provider>
}

export function useDesktopPlugins() {
  const context = useContext(DesktopPluginContext)
  if (!context) throw new Error('useDesktopPlugins must be used within DesktopPluginProvider')
  return context
}
