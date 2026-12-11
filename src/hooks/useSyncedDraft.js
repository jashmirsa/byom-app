import { useState } from 'react'

// Local draft that follows saved data. When the saved value changes (account load, image upload, another save),
// the draft adopts it only if the user has no unsaved edits, so typing is never overwritten.
export function useSyncedDraft(saved) {
  const savedKey = JSON.stringify(saved)
  const [draft, setDraft] = useState(saved)
  const [syncedKey, setSyncedKey] = useState(savedKey)

  if (syncedKey !== savedKey) {
    setSyncedKey(savedKey)
    if (JSON.stringify(draft) === syncedKey) setDraft(saved)
  }

  return [draft, setDraft]
}
