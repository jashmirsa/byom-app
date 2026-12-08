import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { startOfToday, toIsoDate } from '../lib/format'
import { createDefaultPressKit, createId, extractYouTubeId } from '../lib/media'
import { createRateService, mergeRateCard } from '../lib/rateCard'
import { fetchMediaRows, rateCardToRow } from '../lib/mediaRows'
import { supabase } from '../lib/supabase'
import { logError, uploadIfDataUrl } from '../lib/sync'
import { errorMessage } from '../lib/persistRows'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'

const MediaContext = createContext(null)

const EMPTY_MEDIA = {
  pressMedia: [],
  pressKit: createDefaultPressKit(),
  youtubeMixes: [],
  gigGuide: {},
  rateCard: mergeRateCard(null),
}

// Press kit, press photos, mixes and the gig guide are one press_kits row. The rate card is its own row.
// Photos still uploading (or failed) hold a data or blob URL. Those must never be written to the database.
function isUploaded(url) {
  return !/^(data|blob):/.test(url ?? '')
}

function pickMedia(state) {
  return {
    pressMedia: state.pressMedia,
    pressKit: state.pressKit,
    youtubeMixes: state.youtubeMixes,
    gigGuide: state.gigGuide,
  }
}

// Press kit, press photos, mixes and the gig guide are one press_kits row. The rate card is its own row.
// Edits stay local until saveMedia or saveRateCard resolves with { ok, error }.
export function MediaProvider({ children }) {
  const { currentUser } = useAuth()
  const { notify } = useToast()
  const userId = currentUser?.id ?? null
  const [state, setStateValue] = useState(EMPTY_MEDIA)
  const [savedMedia, setSavedMedia] = useState(null)
  const [savedRateCard, setSavedRateCard] = useState(null)
  const stateRef = useRef(EMPTY_MEDIA)
  const userIdRef = useRef(userId)

  // Updates the ref synchronously, so a save that runs right after an edit always sees the latest state.
  const setState = useCallback((change) => {
    const next = typeof change === 'function' ? change(stateRef.current) : change
    stateRef.current = next
    setStateValue(next)
  }, [])

  useEffect(() => {
    userIdRef.current = userId
    if (!userId) {
      setState(EMPTY_MEDIA)
      setSavedMedia(null)
      setSavedRateCard(null)
      return undefined
    }
    let cancelled = false
    fetchMediaRows(userId)
      .then((loaded) => {
        if (cancelled) return
        const next = {
          pressMedia: loaded.pressMedia,
          pressKit: loaded.pressKit,
          youtubeMixes: loaded.youtubeMixes,
          gigGuide: loaded.gigGuide,
          rateCard: loaded.rateCard,
        }
        setState(next)
        setSavedMedia(pickMedia(next))
        setSavedRateCard(next.rateCard)
      })
      .catch((error) => {
        logError('load media', error)
        if (!cancelled) notify('Could not load your media. Refresh to try again.', 'error')
      })
    return () => {
      cancelled = true
    }
  }, [userId, setState, notify])

  // Saves the press kit row. Refuses while any photo is still uploading or failed to upload.
  const saveMedia = useCallback(async () => {
    const ownerId = userIdRef.current
    if (!ownerId) return { ok: false, error: 'Sign in to save your media.' }
    const current = stateRef.current
    if (!current.pressMedia.every((photo) => isUploaded(photo.dataUrl))) {
      return { ok: false, error: 'Some photos are still uploading or failed. Wait for them to finish, then save again.' }
    }
    const snapshot = pickMedia(current)
    const { error } = await supabase.from('press_kits').upsert(
      {
        owner_id: ownerId,
        data: {
          pressKit: snapshot.pressKit,
          pressMedia: snapshot.pressMedia,
          youtubeMixes: snapshot.youtubeMixes,
          gigGuide: snapshot.gigGuide,
        },
      },
      { onConflict: 'owner_id' },
    )
    if (error) {
      logError('save press kit', error)
      return { ok: false, error: errorMessage(error) }
    }
    setSavedMedia(snapshot)
    return { ok: true }
  }, [])

  // Saves the rate card row.
  const saveRateCard = useCallback(async () => {
    const ownerId = userIdRef.current
    if (!ownerId) return { ok: false, error: 'Sign in to save your rate card.' }
    const rateCard = stateRef.current.rateCard
    const { error } = await supabase
      .from('rate_cards')
      .upsert(rateCardToRow(ownerId, rateCard), { onConflict: 'owner_id' })
    if (error) {
      logError('save rate card', error)
      return { ok: false, error: errorMessage(error) }
    }
    setSavedRateCard(rateCard)
    return { ok: true }
  }, [])

  const mediaDirty =
    Boolean(savedMedia) &&
    (state.pressMedia !== savedMedia.pressMedia ||
      state.pressKit !== savedMedia.pressKit ||
      state.youtubeMixes !== savedMedia.youtubeMixes ||
      state.gigGuide !== savedMedia.gigGuide)
  const rateCardDirty = Boolean(savedRateCard) && state.rateCard !== savedRateCard

  // Adds photos to the library; selectForKit also appends them to the press kit in upload order.
  const addPressPhotos = useCallback((photos, { selectForKit = false } = {}) => {
    const uploadedAt = new Date().toISOString()
    const records = photos.map((photo) => ({
      id: createId('photo'),
      selectedForKit: selectForKit,
      uploadedAt,
      ...photo,
    }))
    setState((current) => ({
      ...current,
      pressMedia: [...records, ...current.pressMedia],
      pressKit: selectForKit
        ? {
            ...current.pressKit,
            selectedImageIds: [...current.pressKit.selectedImageIds, ...records.map((record) => record.id)],
          }
        : current.pressKit,
    }))

    // Replace each data URL with its storage URL once it uploads. Failed photos are removed, and the
    // set is saved once every upload has settled.
    const ownerId = userIdRef.current
    if (!ownerId) return
    const uploads = records.map(async (record) => {
      const url = await uploadIfDataUrl(record.dataUrl, `${ownerId}/press/${record.id}.jpg`, { maxDimension: 1400 })
      if (url) {
        setState((current) => ({
          ...current,
          pressMedia: current.pressMedia.map((photo) => (photo.id === record.id ? { ...photo, dataUrl: url } : photo)),
        }))
        return true
      }
      setState((current) => ({
        ...current,
        pressMedia: current.pressMedia.filter((photo) => photo.id !== record.id),
        pressKit: {
          ...current.pressKit,
          selectedImageIds: current.pressKit.selectedImageIds.filter((itemId) => itemId !== record.id),
        },
      }))
      return false
    })
    Promise.all(uploads).then(async (results) => {
      const failed = results.filter((ok) => !ok).length
      if (failed > 0) notify(`${failed} photo(s) could not be uploaded and were removed.`, 'error')
      const saved = await saveMedia()
      if (!saved.ok) notify(`Photos not saved: ${saved.error}`, 'error')
      else if (failed === 0) notify(`${results.length} photo(s) uploaded and saved.`)
    })
  }, [notify, saveMedia, setState])

  const updatePressPhoto = useCallback((id, patch) => {
    setState((current) => ({
      ...current,
      pressMedia: current.pressMedia.map((photo) => (photo.id === id ? { ...photo, ...patch } : photo)),
    }))
  }, [])

  const deletePressPhoto = useCallback((id) => {
    setState((current) => ({
      ...current,
      pressMedia: current.pressMedia.filter((photo) => photo.id !== id),
      pressKit: {
        ...current.pressKit,
        selectedImageIds: current.pressKit.selectedImageIds.filter((itemId) => itemId !== id),
      },
    }))
  }, [])

  const togglePressKitPhoto = useCallback((id) => {
    setState((current) => {
      const selected = current.pressKit.selectedImageIds
      const isSelected = selected.includes(id)
      return {
        ...current,
        pressKit: {
          ...current.pressKit,
          selectedImageIds: isSelected ? selected.filter((itemId) => itemId !== id) : [...selected, id],
        },
        pressMedia: current.pressMedia.map((photo) =>
          photo.id === id ? { ...photo, selectedForKit: !isSelected } : photo,
        ),
      }
    })
  }, [])

  // Moves a selected photo one step earlier (-1) or later (+1) in the press kit order.
  const movePressKitPhoto = useCallback((id, direction) => {
    setState((current) => {
      const ids = [...current.pressKit.selectedImageIds]
      const index = ids.indexOf(id)
      const target = index + direction
      if (index === -1 || target < 0 || target >= ids.length) return current
      ;[ids[index], ids[target]] = [ids[target], ids[index]]
      return { ...current, pressKit: { ...current.pressKit, selectedImageIds: ids } }
    })
  }, [])

  const updatePressKit = useCallback((patch) => {
    setState((current) => ({ ...current, pressKit: { ...current.pressKit, ...patch } }))
  }, [])

  const addMix = useCallback((input) => {
    const youtubeId = extractYouTubeId(input.youtubeUrl)
    if (!youtubeId) return null
    const mix = {
      id: createId('mix'),
      title: input.title.trim(),
      youtubeUrl: input.youtubeUrl.trim(),
      youtubeId,
      genre: (input.genre || '').trim(),
      duration: (input.duration || '').trim(),
      date: toIsoDate(startOfToday()),
      featured: Boolean(input.featured),
    }
    setState((current) => ({ ...current, youtubeMixes: [mix, ...current.youtubeMixes] }))
    return mix
  }, [])

  const updateMix = useCallback((id, patch) => {
    setState((current) => ({
      ...current,
      youtubeMixes: current.youtubeMixes.map((mix) => (mix.id === id ? { ...mix, ...patch } : mix)),
    }))
  }, [])

  const deleteMix = useCallback((id) => {
    setState((current) => ({ ...current, youtubeMixes: current.youtubeMixes.filter((mix) => mix.id !== id) }))
  }, [])

  // The gig guide style is saved whole, as the page owns its defaults.
  const updateGigGuide = useCallback((style) => {
    setState((current) => ({ ...current, gigGuide: style }))
  }, [])

  const updateRateCard = useCallback((patch) => {
    setState((current) => ({ ...current, rateCard: { ...current.rateCard, ...patch } }))
  }, [])

  const updateRateService = useCallback((role, id, patch) => {
    setState((current) => ({
      ...current,
      rateCard: {
        ...current.rateCard,
        services: {
          ...current.rateCard.services,
          [role]: current.rateCard.services[role].map((service) =>
            service.id === id ? { ...service, ...patch } : service,
          ),
        },
      },
    }))
  }, [])

  const addRateService = useCallback((role) => {
    setState((current) => ({
      ...current,
      rateCard: {
        ...current.rateCard,
        services: { ...current.rateCard.services, [role]: [...current.rateCard.services[role], createRateService()] },
      },
    }))
  }, [])

  const removeRateService = useCallback((role, id) => {
    setState((current) => ({
      ...current,
      rateCard: {
        ...current.rateCard,
        services: {
          ...current.rateCard.services,
          [role]: current.rateCard.services[role].filter((service) => service.id !== id),
        },
      },
    }))
  }, [])

  const moveRateService = useCallback((role, id, direction) => {
    setState((current) => {
      const list = [...current.rateCard.services[role]]
      const index = list.findIndex((service) => service.id === id)
      const target = index + direction
      if (index < 0 || target < 0 || target >= list.length) return current
      ;[list[index], list[target]] = [list[target], list[index]]
      return { ...current, rateCard: { ...current.rateCard, services: { ...current.rateCard.services, [role]: list } } }
    })
  }, [])

  const value = useMemo(
    () => ({
      rateCard: state.rateCard,
      updateRateCard,
      updateRateService,
      addRateService,
      removeRateService,
      moveRateService,
      pressMedia: state.pressMedia,
      pressKit: state.pressKit,
      youtubeMixes: state.youtubeMixes,
      gigGuide: state.gigGuide,
      updateGigGuide,
      addPressPhotos,
      updatePressPhoto,
      deletePressPhoto,
      togglePressKitPhoto,
      movePressKitPhoto,
      updatePressKit,
      addMix,
      updateMix,
      deleteMix,
      saveMedia,
      saveRateCard,
      mediaDirty,
      rateCardDirty,
    }),
    [
      state,
      mediaDirty,
      rateCardDirty,
      saveMedia,
      saveRateCard,
      updateGigGuide,
      updateRateCard,
      updateRateService,
      addRateService,
      removeRateService,
      moveRateService,
      addPressPhotos,
      updatePressPhoto,
      deletePressPhoto,
      togglePressKitPhoto,
      movePressKitPhoto,
      updatePressKit,
      addMix,
      updateMix,
      deleteMix,
    ],
  )

  return <MediaContext.Provider value={value}>{children}</MediaContext.Provider>
}

export function useMedia() {
  const context = useContext(MediaContext)
  if (!context) throw new Error('useMedia must be used inside MediaProvider')
  return context
}
