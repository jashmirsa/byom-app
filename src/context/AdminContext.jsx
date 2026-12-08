import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { mergeAdminCard } from '../lib/adminCard'
import { mergeAdminSettings } from '../lib/adminSettings'
import { supabase } from '../lib/supabase'
import { createDebouncer, logError, newId, WRITE_DELAY } from '../lib/sync'
import { useAuth } from './AuthContext'
import { useAdminProfile } from './AdminProfileContext'

const AdminContext = createContext(null)

const EMPTY_PLATFORM = {
  settings: mergeAdminSettings(),
  featuredVenues: [],
  featuredBrands: [],
  adminCard: mergeAdminCard(null),
}

// platform_settings is a single row (id = 1), readable by everyone and writable by admins only.
// Broadcasts are admin-only rows; each one stores the full record in data.
export function AdminProvider({ children }) {
  const { currentUser, isAdmin } = useAuth()
  const { profile } = useAdminProfile()
  const userId = currentUser?.id ?? null
  const [platform, setPlatform] = useState(EMPTY_PLATFORM)
  const [broadcasts, setBroadcasts] = useState([])
  const platformRef = useRef(platform)
  const loadedRef = useRef(null)
  const userIdRef = useRef(userId)
  userIdRef.current = userId
  const scheduleSave = useMemo(() => createDebouncer(WRITE_DELAY), [])

  // Loads the platform settings for everyone.
  useEffect(() => {
    let cancelled = false
    supabase
      .from('platform_settings')
      .select('data')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return
        logError('load platform settings', error)
        const saved = data?.data ?? {}
        const next = {
          settings: mergeAdminSettings(saved.settings),
          featuredVenues: saved.featuredVenues ?? [],
          featuredBrands: saved.featuredBrands ?? [],
          adminCard: mergeAdminCard(saved.adminCard),
        }
        loadedRef.current = next
        platformRef.current = next
        setPlatform(next)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Loads the broadcast log, only for admins.
  useEffect(() => {
    if (!isAdmin) {
      setBroadcasts([])
      return undefined
    }
    let cancelled = false
    supabase
      .from('broadcasts')
      .select('data')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return
        logError('load broadcasts', error)
        setBroadcasts((data ?? []).map((row) => row.data))
      })
    return () => {
      cancelled = true
    }
  }, [isAdmin])

  // Debounced save of the platform document. Skips the write that follows a load.
  useEffect(() => {
    if (!isAdmin || platform === loadedRef.current) return
    scheduleSave(() => {
      supabase
        .from('platform_settings')
        .update({ data: platformRef.current, updated_at: new Date().toISOString() })
        .eq('id', 1)
        .then(({ error }) => logError('save platform settings', error))
    })
  }, [platform, isAdmin, scheduleSave])

  const setPlatformState = useCallback((updater) => {
    setPlatform((current) => {
      const next = updater(current)
      platformRef.current = next
      return next
    })
  }, [])

  const updateSettings = useCallback(
    (patch) => setPlatformState((current) => ({ ...current, settings: { ...current.settings, ...patch } })),
    [setPlatformState],
  )

  const updateToggle = useCallback(
    (key, value) =>
      setPlatformState((current) => ({
        ...current,
        settings: { ...current.settings, toggles: { ...current.settings.toggles, [key]: value } },
      })),
    [setPlatformState],
  )

  const addItem = useCallback(
    (listKey, item) =>
      setPlatformState((current) => ({
        ...current,
        [listKey]: [...current[listKey], { id: newId(), ...item }],
      })),
    [setPlatformState],
  )

  const removeItem = useCallback(
    (listKey, id) =>
      setPlatformState((current) => ({
        ...current,
        [listKey]: current[listKey].filter((item) => item.id !== id),
      })),
    [setPlatformState],
  )

  // Writes the public admin card right away and updates the open admin views. Images are uploaded by the caller.
  const publishAdminCard = useCallback(async (card) => {
    const next = { ...platformRef.current, adminCard: card }
    // Mark as already saved so the debounced platform save does not write the same document twice.
    loadedRef.current = next
    platformRef.current = next
    setPlatform(next)
    const { error } = await supabase
      .from('platform_settings')
      .update({ data: next, updated_at: new Date().toISOString() })
      .eq('id', 1)
    if (error) {
      logError('publish admin card', error)
      return { ok: false, error }
    }
    return { ok: true }
  }, [])

  const addBroadcast = useCallback(
    (fields) => {
      const record = { ...fields, id: newId(), createdAt: new Date().toISOString() }
      setBroadcasts((current) => [record, ...current])
      supabase
        .from('broadcasts')
        .insert({
          id: record.id,
          created_by: userIdRef.current,
          title: record.title,
          body: record.body,
          target: record.audience,
          recipient_count: record.recipientCount ?? 0,
          data: record,
        })
        .then(({ error }) => logError('save broadcast', error))
      return record
    },
    [],
  )

  const deleteBroadcast = useCallback((id) => {
    setBroadcasts((current) => current.filter((item) => item.id !== id))
    supabase
      .from('broadcasts')
      .delete()
      .eq('id', id)
      .then(({ error }) => logError('delete broadcast', error))
  }, [])

  // Name and photo come from the admin profile so every admin surface shows one identity.
  const adminCard = useMemo(
    () => ({
      ...platform.adminCard,
      displayName: profile.displayName,
      profilePicture: profile.avatarUrl,
    }),
    [platform.adminCard, profile.displayName, profile.avatarUrl],
  )

  const value = useMemo(
    () => ({
      settings: platform.settings,
      featuredVenues: platform.featuredVenues,
      featuredBrands: platform.featuredBrands,
      adminCard,
      updateSettings,
      updateToggle,
      addItem,
      removeItem,
      publishAdminCard,
      broadcasts,
      addBroadcast,
      deleteBroadcast,
    }),
    [platform, adminCard, broadcasts, updateSettings, updateToggle, addItem, removeItem, publishAdminCard, addBroadcast, deleteBroadcast],
  )

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>
}

export function useAdmin() {
  const context = useContext(AdminContext)
  if (!context) throw new Error('useAdmin must be used inside AdminProvider')
  return context
}
