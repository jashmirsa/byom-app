import { useCallback, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { loadJson, saveJson } from '../lib/storage'

const keyFor = (userId) => `byom-help-mastery:${userId ?? 'guest'}`

// Tracks which guides the current user has marked as learned, stored per user in this browser.
export function useGuideMastery() {
  const { currentUser } = useAuth()
  const key = keyFor(currentUser?.id)
  const [store, setStore] = useState(() => ({ key, ids: loadJson(key, []) }))
  const learnedIds = store.key === key ? store.ids : loadJson(key, [])

  const toggleLearned = useCallback(
    (guideId) => {
      const current = store.key === key ? store.ids : loadJson(key, [])
      const next = current.includes(guideId) ? current.filter((id) => id !== guideId) : [...current, guideId]
      saveJson(key, next)
      setStore({ key, ids: next })
    },
    [key, store],
  )

  return { learnedIds, toggleLearned }
}
