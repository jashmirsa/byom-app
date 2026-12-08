import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createId } from '../lib/media'
import { supabase } from '../lib/supabase'
import { diffById, logError, newId } from '../lib/sync'
import { useAuth } from './AuthContext'

const NetworkingContext = createContext(null)

// Each list is stored as networking_items rows; the category column names the list.
const LISTS = {
  scoutedVenues: 'scouted_venue',
  socialCampaigns: 'social_campaign',
  contentCalendar: 'content_post',
  contentVault: 'content_vault',
  brandCrm: 'brand_crm',
  savedPitches: 'pitch_draft',
}

const EMPTY_STATE = Object.fromEntries(Object.keys(LISTS).map((key) => [key, []]))

// Writes the changed items of each list. Upserts new and edited rows and deletes removed ones.
function persistLists(ownerId, prev, next) {
  for (const [key, category] of Object.entries(LISTS)) {
    if (prev[key] === next[key]) continue
    const { changed, removed } = diffById(prev[key], next[key])
    if (changed.length > 0) {
      supabase
        .from('networking_items')
        .upsert(changed.map((item) => ({ id: item.id, owner_id: ownerId, category, data: item })))
        .then(({ error }) => logError(`save ${category}`, error))
    }
    if (removed.length > 0) {
      supabase
        .from('networking_items')
        .delete()
        .in('id', removed)
        .then(({ error }) => logError(`delete ${category}`, error))
    }
  }
}

export function NetworkingProvider({ children }) {
  const { currentUser } = useAuth()
  const userId = currentUser?.id ?? null
  const [state, setState] = useState(EMPTY_STATE)
  const stateRef = useRef(state)
  const userIdRef = useRef(userId)

  useEffect(() => {
    userIdRef.current = userId
    if (!userId) {
      stateRef.current = EMPTY_STATE
      setState(EMPTY_STATE)
      return undefined
    }
    let cancelled = false
    supabase
      .from('networking_items')
      .select('id, category, data')
      .eq('owner_id', userId)
      .order('created_at', { ascending: true })
      .then(({ data, error }) => {
        if (cancelled) return
        logError('load networking', error)
        const next = Object.fromEntries(Object.keys(LISTS).map((key) => [key, []]))
        for (const row of data ?? []) {
          const key = Object.keys(LISTS).find((listKey) => LISTS[listKey] === row.category)
          if (key) next[key].push({ ...row.data, id: row.id })
        }
        stateRef.current = next
        setState(next)
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  // Replaces the lists that changed and saves the differences.
  const commit = useCallback((next) => {
    const prev = stateRef.current
    stateRef.current = next
    setState(next)
    if (userIdRef.current) persistLists(userIdRef.current, prev, next)
  }, [])

  // Applies an updater to one list without touching the others.
  const updateList = useCallback(
    (key, updater) => {
      const current = stateRef.current
      commit({ ...current, [key]: updater(current[key]) })
    },
    [commit],
  )

  const addVenue = useCallback(
    (input) => updateList('scoutedVenues', (list) => [{ id: newId(), ...input }, ...list]),
    [updateList],
  )

  const setVenueStatus = useCallback(
    (id, status) =>
      updateList('scoutedVenues', (list) => list.map((venue) => (venue.id === id ? { ...venue, status } : venue))),
    [updateList],
  )

  const deleteVenue = useCallback(
    (id) => updateList('scoutedVenues', (list) => list.filter((venue) => venue.id !== id)),
    [updateList],
  )

  const addCampaign = useCallback(
    (input) => updateList('socialCampaigns', (list) => [{ id: newId(), checklist: [], ...input }, ...list]),
    [updateList],
  )

  const toggleCampaignStep = useCallback(
    (campaignId, stepId) =>
      updateList('socialCampaigns', (list) =>
        list.map((campaign) =>
          campaign.id === campaignId
            ? {
                ...campaign,
                checklist: campaign.checklist.map((step) => (step.id === stepId ? { ...step, done: !step.done } : step)),
              }
            : campaign,
        ),
      ),
    [updateList],
  )

  const addCampaignStep = useCallback(
    (campaignId, label) =>
      updateList('socialCampaigns', (list) =>
        list.map((campaign) =>
          campaign.id === campaignId
            ? { ...campaign, checklist: [...campaign.checklist, { id: createId('step'), label, done: false }] }
            : campaign,
        ),
      ),
    [updateList],
  )

  const deleteCampaign = useCallback(
    (id) => updateList('socialCampaigns', (list) => list.filter((campaign) => campaign.id !== id)),
    [updateList],
  )

  const addPost = useCallback(
    (input) => updateList('contentCalendar', (list) => [...list, { id: newId(), ...input }]),
    [updateList],
  )

  const setPostStatus = useCallback(
    (id, status) =>
      updateList('contentCalendar', (list) => list.map((post) => (post.id === id ? { ...post, status } : post))),
    [updateList],
  )

  const deletePost = useCallback(
    (id) => updateList('contentCalendar', (list) => list.filter((post) => post.id !== id)),
    [updateList],
  )

  const addVaultItem = useCallback(
    (input) => updateList('contentVault', (list) => [{ id: newId(), ...input }, ...list]),
    [updateList],
  )

  const deleteVaultItem = useCallback(
    (id) => updateList('contentVault', (list) => list.filter((item) => item.id !== id)),
    [updateList],
  )

  const addBrand = useCallback(
    (input) => updateList('brandCrm', (list) => [{ id: newId(), ...input }, ...list]),
    [updateList],
  )

  const setBrandStatus = useCallback(
    (id, status) =>
      updateList('brandCrm', (list) => list.map((brand) => (brand.id === id ? { ...brand, status } : brand))),
    [updateList],
  )

  const deleteBrand = useCallback(
    (id) => updateList('brandCrm', (list) => list.filter((brand) => brand.id !== id)),
    [updateList],
  )

  const savePitch = useCallback(
    (input) => updateList('savedPitches', (list) => [{ id: newId(), ...input }, ...list]),
    [updateList],
  )

  const deletePitch = useCallback(
    (id) => updateList('savedPitches', (list) => list.filter((pitch) => pitch.id !== id)),
    [updateList],
  )

  const value = useMemo(
    () => ({
      ...state,
      addVenue,
      setVenueStatus,
      deleteVenue,
      addCampaign,
      toggleCampaignStep,
      addCampaignStep,
      deleteCampaign,
      addPost,
      setPostStatus,
      deletePost,
      addVaultItem,
      deleteVaultItem,
      addBrand,
      setBrandStatus,
      deleteBrand,
      savePitch,
      deletePitch,
    }),
    [
      state,
      addVenue,
      setVenueStatus,
      deleteVenue,
      addCampaign,
      toggleCampaignStep,
      addCampaignStep,
      deleteCampaign,
      addPost,
      setPostStatus,
      deletePost,
      addVaultItem,
      deleteVaultItem,
      addBrand,
      setBrandStatus,
      deleteBrand,
      savePitch,
      deletePitch,
    ],
  )

  return <NetworkingContext.Provider value={value}>{children}</NetworkingContext.Provider>
}

export function useNetworking() {
  const context = useContext(NetworkingContext)
  if (!context) throw new Error('useNetworking must be used inside NetworkingProvider')
  return context
}
