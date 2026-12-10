import { createDefaultPressKit } from './media'
import { mergeRateCard } from './rateCard'
import { supabase } from './supabase'
import { logError } from './sync'

// Drops null and undefined values so mergeRateCard keeps its defaults for missing columns.
function withoutEmpty(object) {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== null && value !== undefined))
}

export function rateCardFromRow(row) {
  if (!row) return mergeRateCard(null)
  return mergeRateCard(
    withoutEmpty({
      finish: row.finish,
      label: row.card_label,
      currency: row.currency,
      validUntil: row.valid_until ?? '',
      terms: row.terms,
      services: row.services,
    }),
  )
}

export function rateCardToRow(ownerId, rateCard) {
  return {
    owner_id: ownerId,
    finish: rateCard.finish,
    card_label: rateCard.label,
    currency: rateCard.currency,
    valid_until: rateCard.validUntil || null,
    terms: rateCard.terms,
    services: rateCard.services,
  }
}

// press_kits.data holds { pressKit, pressMedia, youtubeMixes, gigGuide }.
export function mediaFromRows(pressRow, rateRow) {
  const data = pressRow?.data ?? {}
  return {
    pressKit: { ...createDefaultPressKit(), ...(data.pressKit ?? {}) },
    pressMedia: Array.isArray(data.pressMedia) ? data.pressMedia : [],
    youtubeMixes: Array.isArray(data.youtubeMixes) ? data.youtubeMixes : [],
    gigGuide: data.gigGuide ?? {},
    rateCard: rateCardFromRow(rateRow),
  }
}

// The public press link only appears once the owner has saved press kit content.
export function hasPressKitContent(media) {
  return Boolean(media?.pressKit?.displayName?.trim() || media?.pressMedia?.length)
}

export async function fetchMediaRows(ownerId) {
  const [press, rate] = await Promise.all([
    supabase.from('press_kits').select('data').eq('owner_id', ownerId).maybeSingle(),
    supabase.from('rate_cards').select('*').eq('owner_id', ownerId).maybeSingle(),
  ])
  logError('load press kit', press.error)
  logError('load rate card', rate.error)
  return mediaFromRows(press.data, rate.data)
}
