import { supabase } from './supabase'

// Human-readable text for a Supabase error, so the UI can show it instead of a silent failure.
export function errorMessage(error) {
  if (!error) return ''
  return error.message || error.details || 'The change could not be saved. Please try again.'
}

// Saves one collection to a table and returns the confirmed rows.
// New items are inserted without a client id so Postgres assigns the uuid, then updated with
// links remapped to those real ids. Returns { items } or { error }.
export async function persistRows({ table, ownerId, prev, next, toRow, fromRow, remapLinks = (item) => item }) {
  if (prev === next) return { items: next }

  const prevById = new Map(prev.map((item) => [item.id, item]))
  const nextIds = new Set(next.map((item) => item.id))
  const removed = prev.filter((item) => !nextIds.has(item.id)).map((item) => item.id)
  const created = next.filter((item) => !prevById.has(item.id))
  const changed = next.filter((item) => prevById.has(item.id) && prevById.get(item.id) !== item)

  // Phase 1: insert new rows so the database assigns their ids.
  const idMap = new Map()
  for (const item of created) {
    const { data, error } = await supabase.from(table).insert(toRow(ownerId, item)).select().single()
    if (error) return { error }
    idMap.set(item.id, data.id)
  }

  // Phase 2: write the final values for new and edited rows, using real ids.
  const saved = new Map()
  for (const item of [...created, ...changed]) {
    const realId = idMap.get(item.id) ?? item.id
    const payload = toRow(ownerId, remapLinks({ ...item, id: realId }, idMap))
    const { data, error } = await supabase.from(table).update(payload).eq('id', realId).select().single()
    if (error) return { error }
    saved.set(item.id, fromRow(data))
  }

  if (removed.length > 0) {
    const { error } = await supabase.from(table).delete().in('id', removed)
    if (error) return { error }
  }

  return { items: next.map((item) => saved.get(item.id) ?? item) }
}
