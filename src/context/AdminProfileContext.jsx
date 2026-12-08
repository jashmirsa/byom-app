import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { loadJson, saveJson, uploadMediaFile } from '../lib/storage'
import { isDataUrl, logError, newId } from '../lib/sync'
import { useAuth } from './AuthContext'
import {
  ADMIN_AVATAR_PATH,
  ADMIN_COVER_PATH,
  ADMIN_DEV_NOTES_CACHE_KEY,
  ADMIN_DEV_NOTES_KEY,
  ADMIN_PROFILE_BUCKET,
  ADMIN_PROFILE_CACHE_KEY,
  ADMIN_PROFILE_KEY,
  DEV_NOTE_CATEGORIES,
  cleanNoteText,
  normalizeAdminProfile,
  normalizeDevNotes,
} from '../lib/adminProfile'

const AdminProfileContext = createContext(null)

// Admin identity (name, photo, role, contact) and admin dev notes, persisted in app_settings.
// localStorage keeps the last known values so the UI renders before the network responds.
export function AdminProfileProvider({ children }) {
  const { currentUser } = useAuth()
  const userId = currentUser?.id ?? null
  const [profile, setProfile] = useState(() => normalizeAdminProfile(loadJson(ADMIN_PROFILE_CACHE_KEY, null)))
  const [devNotes, setDevNotes] = useState(() => normalizeDevNotes(loadJson(ADMIN_DEV_NOTES_CACHE_KEY, null)))

  const applyProfile = useCallback((value) => {
    const next = normalizeAdminProfile(value)
    setProfile(next)
    saveJson(ADMIN_PROFILE_CACHE_KEY, next)
  }, [])

  const applyDevNotes = useCallback((value) => {
    const next = normalizeDevNotes(value)
    setDevNotes(next)
    saveJson(ADMIN_DEV_NOTES_CACHE_KEY, next)
  }, [])

  useEffect(() => {
    let cancelled = false
    supabase
      .from('app_settings')
      .select('key, value')
      .in('key', [ADMIN_PROFILE_KEY, ADMIN_DEV_NOTES_KEY])
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          logError('load admin settings', error)
          return
        }
        for (const row of data ?? []) {
          if (row.key === ADMIN_PROFILE_KEY) applyProfile(row.value)
          if (row.key === ADMIN_DEV_NOTES_KEY) applyDevNotes(row.value)
        }
      })

    const channel = supabase
      .channel('admin-profile-settings')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'app_settings' },
        (payload) => {
          const row = payload.new
          if (!row?.key) return
          if (row.key === ADMIN_PROFILE_KEY) applyProfile(row.value)
          if (row.key === ADMIN_DEV_NOTES_KEY) applyDevNotes(row.value)
        },
      )
      .subscribe()

    return () => {
      cancelled = true
      supabase.removeChannel(channel)
    }
  }, [applyProfile, applyDevNotes])

  const persist = useCallback(
    async (key, value) => {
      const { error } = await supabase.from('app_settings').upsert(
        { key, value, updated_at: new Date().toISOString(), updated_by: userId },
        { onConflict: 'key' },
      )
      if (error) logError(`save ${key}`, error)
      return !error
    },
    [userId],
  )

  // Returns { ok, profile } or { ok: false, error }. Images are uploaded first, so the row only stores public URLs.
  const saveAdminProfile = useCallback(
    async (input) => {
      const next = normalizeAdminProfile(input)
      const uploads = [
        ['avatarUrl', ADMIN_AVATAR_PATH, 400],
        ['coverUrl', ADMIN_COVER_PATH, 1400],
      ]
      for (const [key, path, maxDimension] of uploads) {
        if (!isDataUrl(next[key])) continue
        try {
          next[key] = await uploadMediaFile(next[key], path, { maxDimension, bucket: ADMIN_PROFILE_BUCKET })
        } catch (error) {
          logError(`upload admin ${key}`, error)
          return { ok: false, error: 'Image upload failed. Nothing was saved.' }
        }
      }
      if (!(await persist(ADMIN_PROFILE_KEY, next))) {
        return { ok: false, error: 'Could not save the admin profile.' }
      }
      applyProfile(next)
      return { ok: true, profile: next }
    },
    [persist, applyProfile],
  )

  const commitDevNotes = useCallback(
    async (next) => {
      const previous = devNotes
      applyDevNotes(next)
      if (await persist(ADMIN_DEV_NOTES_KEY, next)) return true
      applyDevNotes(previous)
      return false
    },
    [devNotes, persist, applyDevNotes],
  )

  const addDevNote = useCallback(
    (text, category) => {
      const cleaned = cleanNoteText(text)
      if (!cleaned) return Promise.resolve(false)
      const note = {
        id: newId(),
        text: cleaned,
        category: Object.hasOwn(DEV_NOTE_CATEGORIES, category) ? category : 'note',
        done: false,
        createdAt: new Date().toISOString(),
      }
      return commitDevNotes([note, ...devNotes])
    },
    [devNotes, commitDevNotes],
  )

  const toggleDevNote = useCallback(
    (id) => commitDevNotes(devNotes.map((note) => (note.id === id ? { ...note, done: !note.done } : note))),
    [devNotes, commitDevNotes],
  )

  const deleteDevNote = useCallback(
    (id) => commitDevNotes(devNotes.filter((note) => note.id !== id)),
    [devNotes, commitDevNotes],
  )

  const value = useMemo(
    () => ({ profile, saveAdminProfile, devNotes, addDevNote, toggleDevNote, deleteDevNote }),
    [profile, saveAdminProfile, devNotes, addDevNote, toggleDevNote, deleteDevNote],
  )

  return <AdminProfileContext.Provider value={value}>{children}</AdminProfileContext.Provider>
}

export function useAdminProfile() {
  const context = useContext(AdminProfileContext)
  if (!context) throw new Error('useAdminProfile must be used within AdminProfileProvider')
  return context
}
