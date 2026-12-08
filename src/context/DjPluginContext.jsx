import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'
import { logError, WRITE_DELAY } from '../lib/sync'

const DjPluginContext = createContext(null)

export function DjPluginProvider({ children }) {
  const { currentUser } = useAuth()
  const [pluginStatus, setPluginStatus] = useState(null)
  const [crates, setCrates] = useState([])
  const [loading, setLoading] = useState(false)
  const pendingRef = useRef(new Map())
  const timerRef = useRef(null)

  // Load plugin unlock status
  const loadPluginStatus = useCallback(async () => {
    if (!currentUser?.id) return
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('user_plugins')
        .select('*')
        .eq('user_id', currentUser.id)
        .maybeSingle()

      if (error) {
        logError('load dj plugin status', error)
        return
      }

      // If no record exists, create one
      if (!data) {
        const { data: newRecord, error: insertError } = await supabase
          .from('user_plugins')
          .insert([{ user_id: currentUser.id }])
          .select()
          .single()

        if (insertError) {
          logError('create dj plugin record', insertError)
        } else {
          setPluginStatus(newRecord)
        }
      } else {
        setPluginStatus(data)
      }
    } finally {
      setLoading(false)
    }
  }, [currentUser?.id])

  // Load user's crates
  const loadCrates = useCallback(async () => {
    if (!currentUser?.id || !pluginStatus?.dj_prep_unlocked) return
    try {
      const { data, error } = await supabase
        .from('dj_crates')
        .select('*')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: true })

      if (error) {
        logError('load dj crates', error)
        return
      }

      setCrates(data || [])
    } catch (err) {
      logError('fetch dj crates', err)
    }
  }, [currentUser?.id, pluginStatus?.dj_prep_unlocked])

  useEffect(() => {
    loadPluginStatus()
  }, [loadPluginStatus])

  useEffect(() => {
    loadCrates()
  }, [loadCrates])

  // Update plugin unlock status (admin only)
  const updatePluginStatus = useCallback(
    async (userId, djPrepUnlocked) => {
      const { error } = await supabase
        .from('user_plugins')
        .update({
          dj_prep_unlocked: djPrepUnlocked,
          unlocked_at: djPrepUnlocked ? new Date().toISOString() : null,
          unlocked_by: currentUser?.id,
        })
        .eq('user_id', userId)

      if (error) {
        logError('update plugin status', error)
        return { ok: false, error: error.message }
      }

      if (userId === currentUser?.id) {
        await loadPluginStatus()
      }

      return { ok: true }
    },
    [currentUser?.id, loadPluginStatus],
  )

  // Create a new crate
  const createCrate = useCallback(
    async (name, colorAccent = '#06B6D4') => {
      if (!currentUser?.id) return { ok: false, error: 'Not authenticated' }

      const { data, error } = await supabase
        .from('dj_crates')
        .insert([{ user_id: currentUser.id, name, color_accent: colorAccent }])
        .select()
        .single()

      if (error) {
        logError('create dj crate', error)
        return { ok: false, error: error.message }
      }

      setCrates((prev) => [...prev, data])
      return { ok: true, crate: data }
    },
    [currentUser?.id],
  )

  // Update a crate
  const updateCrate = useCallback(
    async (crateId, updates) => {
      const { error } = await supabase.from('dj_crates').update(updates).eq('id', crateId)

      if (error) {
        logError('update dj crate', error)
        return { ok: false, error: error.message }
      }

      setCrates((prev) => prev.map((c) => (c.id === crateId ? { ...c, ...updates } : c)))
      return { ok: true }
    },
    [],
  )

  // Delete a crate
  const deleteCrate = useCallback(async (crateId) => {
    const { error } = await supabase.from('dj_crates').delete().eq('id', crateId)

    if (error) {
      logError('delete dj crate', error)
      return { ok: false, error: error.message }
    }

    setCrates((prev) => prev.filter((c) => c.id !== crateId))
    return { ok: true }
  }, [])

  // Add track to crate
  const addTrack = useCallback(async (crateId, trackData) => {
    const { data, error } = await supabase
      .from('dj_crate_tracks')
      .insert([{ crate_id: crateId, ...trackData }])
      .select()
      .single()

    if (error) {
      logError('add track to crate', error)
      return { ok: false, error: error.message }
    }

    return { ok: true, track: data }
  }, [])

  // Load tracks for a crate
  const loadCrateTracks = useCallback(async (crateId) => {
    const { data, error } = await supabase
      .from('dj_crate_tracks')
      .select('*')
      .eq('crate_id', crateId)
      .order('created_at', { ascending: true })

    if (error) {
      logError('load crate tracks', error)
      return []
    }

    return data || []
  }, [])

  const value = useMemo(
    () => ({
      pluginStatus,
      crates,
      loading,
      loadPluginStatus,
      loadCrates,
      updatePluginStatus,
      createCrate,
      updateCrate,
      deleteCrate,
      addTrack,
      loadCrateTracks,
    }),
    [pluginStatus, crates, loading, loadPluginStatus, loadCrates, updatePluginStatus, createCrate, updateCrate, deleteCrate, addTrack, loadCrateTracks],
  )

  return <DjPluginContext.Provider value={value}>{children}</DjPluginContext.Provider>
}

export function useDjPlugin() {
  const context = useContext(DjPluginContext)
  if (!context) {
    throw new Error('useDjPlugin must be used inside DjPluginProvider')
  }
  return context
}
