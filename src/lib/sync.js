import { uploadMediaFile } from './storage'

export const WRITE_DELAY = 400

export const newId = () => globalThis.crypto.randomUUID()

export function isDataUrl(value) {
  return typeof value === 'string' && value.startsWith('data:')
}

export function logError(label, error) {
  if (error) console.error(`[supabase] ${label}:`, error.message ?? error)
}

// Returns items added or changed (compared by reference) and the ids that were removed.
export function diffById(prev = [], next = []) {
  const prevById = new Map(prev.map((item) => [item.id, item]))
  const nextIds = new Set(next.map((item) => item.id))
  return {
    changed: next.filter((item) => prevById.get(item.id) !== item),
    removed: prev.filter((item) => !nextIds.has(item.id)).map((item) => item.id),
  }
}

// Uploads a data URL to the byom-media bucket. Returns the public URL, or '' if the upload fails.
export async function uploadIfDataUrl(value, objectPath, options) {
  if (!isDataUrl(value)) return value ?? ''
  try {
    return await uploadMediaFile(value, objectPath, options)
  } catch (error) {
    console.error('[storage] upload failed:', error)
    return ''
  }
}

// Returns a function that runs the latest task after the calls stop for `delay` ms.
export function createDebouncer(delay = WRITE_DELAY) {
  let timer = null
  return (task) => {
    clearTimeout(timer)
    timer = setTimeout(task, delay)
  }
}
