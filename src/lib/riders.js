import { supabase } from './supabase'
import { newId, isDataUrl, uploadIfDataUrl } from './sync'
import { errorMessage } from './persistRows'
import { DEFAULT_ACCENT } from './appConfig'

export const RIDER_LOGO_OPTIONS = { maxDimension: 600, outputType: 'image/png', quality: 0.92 }

// Card colours are inline hex and rgba so html2canvas can rasterise every preset for export.
// Frosted Glass uses a gradient and a translucent panel instead of backdrop-filter, which the exporter cannot draw.
export const RIDER_PRESETS = [
  { id: 'matte-dark', label: 'Matte Dark', background: '#09090B', panel: 'rgba(255,255,255,0.03)', text: '#FAFAFA', muted: '#A1A1AA', rule: 'rgba(255,255,255,0.12)' },
  { id: 'frosted-glass', label: 'Frosted Glass', background: 'linear-gradient(145deg,#1E293B 0%,#0F172A 100%)', panel: 'rgba(255,255,255,0.07)', text: '#F8FAFC', muted: '#CBD5E1', rule: 'rgba(255,255,255,0.18)' },
  { id: 'clean-light', label: 'Clean Light', background: '#FFFFFF', panel: 'rgba(9,9,11,0.03)', text: '#09090B', muted: '#52525B', rule: 'rgba(9,9,11,0.12)' },
]

export const HEADER_LAYOUTS = [
  { id: 'stacked', label: 'Stacked' },
  { id: 'inline', label: 'Inline' },
]
export const LOGO_ALIGNMENTS = [
  { id: 'left', label: 'Left' },
  { id: 'center', label: 'Centre' },
  { id: 'right', label: 'Right' },
]
export const LOGO_SIZES = [
  { id: 'sm', label: 'Small' },
  { id: 'md', label: 'Medium' },
  { id: 'lg', label: 'Large' },
]

export const HOSPITALITY_STARTERS = ['Drinks', 'Food & dietary', 'Green room', 'Guest list & passes', 'Transport & transfers', 'Accommodation']
export const TECHNICAL_STARTERS = ['DJ booth & decks', 'Mixer', 'Booth monitors', 'Microphone / MC', 'Stage power', 'Soundcheck']

const HEX_COLOR = /^#[0-9a-f]{6}$/i
const ITEM_LABEL_MAX = 120
const ITEM_DETAIL_MAX = 240

export const DEFAULT_RIDER_STYLE = {
  preset: 'matte-dark',
  accent: null, // null means "use the app accent", the default the Brand Kit falls back to
  headerLayout: 'stacked',
  logoAlign: 'left',
  logoSize: 'md',
  logoOverride: '',
  showMeta: true,
  showContact: true,
  showFooter: true,
}

const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback)

// Merges a saved style with the defaults. Unknown values fall back, so an old or corrupt row still renders.
export function resolveRiderStyle(saved) {
  const style = saved && typeof saved === 'object' ? saved : {}
  return {
    preset: pick(style.preset, RIDER_PRESETS.map((item) => item.id), DEFAULT_RIDER_STYLE.preset),
    accent: typeof style.accent === 'string' && HEX_COLOR.test(style.accent) ? style.accent.toLowerCase() : null,
    headerLayout: pick(style.headerLayout, HEADER_LAYOUTS.map((item) => item.id), DEFAULT_RIDER_STYLE.headerLayout),
    logoAlign: pick(style.logoAlign, LOGO_ALIGNMENTS.map((item) => item.id), DEFAULT_RIDER_STYLE.logoAlign),
    logoSize: pick(style.logoSize, LOGO_SIZES.map((item) => item.id), DEFAULT_RIDER_STYLE.logoSize),
    logoOverride: typeof style.logoOverride === 'string' ? style.logoOverride : '',
    showMeta: style.showMeta !== false,
    showContact: style.showContact !== false,
    showFooter: style.showFooter !== false,
  }
}

export function resolveRiderPreset(id) {
  return RIDER_PRESETS.find((item) => item.id === id) ?? RIDER_PRESETS[0]
}

export function resolveAccent(style, appAccent) {
  return style.accent || (HEX_COLOR.test(appAccent ?? '') ? appAccent : DEFAULT_ACCENT)
}

// Keeps only items with a label. Each item gets a stable id so React keys and reordering stay correct.
export function normaliseRiderItems(items) {
  if (!Array.isArray(items)) return []
  return items
    .filter((item) => item && typeof item.label === 'string' && item.label.trim())
    .map((item) => ({
      id: typeof item.id === 'string' && item.id ? item.id : newId(),
      label: item.label.trim().slice(0, ITEM_LABEL_MAX),
      detail: typeof item.detail === 'string' ? item.detail.trim().slice(0, ITEM_DETAIL_MAX) : '',
    }))
}

export function copyRiderItems(items) {
  return items.map((item) => ({ ...item, id: newId() }))
}

// Copies only the gig fields a rider prints, so the rider still reads correctly if the gig is later changed or removed.
export function snapshotFromGig(gig) {
  return {
    eventName: gig.eventName || '',
    date: gig.date || '',
    time: gig.time || '',
    endTime: gig.endTime || '',
    venue: gig.venue || '',
    city: gig.city || '',
  }
}

export function createRiderDraft({ gig = null, title = 'Untitled rider' } = {}) {
  return {
    id: newId(),
    gigId: gig?.id ?? '',
    gigSnapshot: gig ? snapshotFromGig(gig) : {},
    title,
    includeHospitality: true,
    includeTechnical: false,
    hospitalityItems: HOSPITALITY_STARTERS.map((label) => ({ id: newId(), label, detail: '' })),
    technicalItems: TECHNICAL_STARTERS.map((label) => ({ id: newId(), label, detail: '' })),
    styleConfig: { ...DEFAULT_RIDER_STYLE },
  }
}

export function duplicateRiderDraft(rider) {
  return {
    ...rider,
    id: newId(),
    title: `${rider.title} (copy)`,
    hospitalityItems: copyRiderItems(rider.hospitalityItems),
    technicalItems: copyRiderItems(rider.technicalItems),
    styleConfig: { ...rider.styleConfig },
  }
}

function fromRiderRow(row) {
  return {
    id: row.id,
    gigId: row.gig_id ?? '',
    gigSnapshot: row.gig_snapshot && typeof row.gig_snapshot === 'object' ? row.gig_snapshot : {},
    title: row.title || 'Untitled rider',
    includeHospitality: row.include_hospitality !== false,
    includeTechnical: Boolean(row.include_technical),
    hospitalityItems: normaliseRiderItems(row.hospitality_items),
    technicalItems: normaliseRiderItems(row.technical_items),
    styleConfig: resolveRiderStyle(row.style_config),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function toRiderRow(userId, rider) {
  const hasGig = Boolean(rider.gigId)
  return {
    id: rider.id,
    user_id: userId,
    gig_id: hasGig ? rider.gigId : null,
    gig_snapshot: hasGig ? rider.gigSnapshot ?? {} : {},
    title: rider.title.trim().slice(0, 120) || 'Untitled rider',
    include_hospitality: rider.includeHospitality,
    include_technical: rider.includeTechnical,
    hospitality_items: normaliseRiderItems(rider.hospitalityItems),
    technical_items: normaliseRiderItems(rider.technicalItems),
    style_config: resolveRiderStyle(rider.styleConfig),
    updated_at: new Date().toISOString(),
  }
}

export async function fetchRiders(userId) {
  const { data, error } = await supabase
    .from('riders')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
  if (error) throw new Error(errorMessage(error))
  return (data ?? []).map(fromRiderRow)
}

export async function fetchRiderById(riderId) {
  const { data, error } = await supabase.from('riders').select('*').eq('id', riderId).maybeSingle()
  if (error) throw new Error(errorMessage(error))
  return data ? fromRiderRow(data) : null
}

// Props for RiderCard, built from a saved rider and the user's brand kit and app accent.
export function riderCardProps(rider, brandKit, appAccent) {
  const style = resolveRiderStyle(rider.styleConfig)
  return {
    rider: {
      ...rider,
      hospitalityItems: normaliseRiderItems(rider.hospitalityItems),
      technicalItems: normaliseRiderItems(rider.technicalItems),
    },
    brand: brandKit,
    logoSrc: style.logoOverride || brandKit.logo || '',
    accent: resolveAccent(style, appAccent),
    preset: resolveRiderPreset(style.preset),
    style,
  }
}

// Returns a Map of gig id to its most recently updated linked rider.
export async function fetchLinkedRidersByGig(userId) {
  const { data, error } = await supabase
    .from('riders')
    .select('id, gig_id, title, include_hospitality, include_technical, updated_at')
    .eq('user_id', userId)
    .not('gig_id', 'is', null)
    .order('updated_at', { ascending: false })
  if (error) throw new Error(errorMessage(error))
  const byGig = new Map()
  for (const row of data ?? []) {
    if (!byGig.has(row.gig_id)) {
      byGig.set(row.gig_id, {
        id: row.id,
        title: row.title,
        includeHospitality: row.include_hospitality,
        includeTechnical: row.include_technical,
        updatedAt: row.updated_at,
      })
    }
  }
  return byGig
}

// Uploads a new logo override to the user's media bucket. Already-hosted URLs pass through unchanged.
export async function resolveRiderLogo(userId, value) {
  if (!isDataUrl(value)) return value ?? ''
  const url = await uploadIfDataUrl(value, `${userId}/riders/logo-${newId()}.png`, RIDER_LOGO_OPTIONS)
  if (!url) throw new Error('Logo upload failed. Try a smaller image.')
  return url
}

// Upserts by id, so a new draft is inserted and a saved rider is updated.
export async function saveRider(userId, rider) {
  const style = { ...rider.styleConfig, logoOverride: await resolveRiderLogo(userId, rider.styleConfig.logoOverride) }
  const { data, error } = await supabase
    .from('riders')
    .upsert(toRiderRow(userId, { ...rider, styleConfig: style }), { onConflict: 'id' })
    .select('*')
    .single()
  if (error) throw new Error(errorMessage(error))
  return fromRiderRow(data)
}

export async function deleteRider(riderId) {
  const { error } = await supabase.from('riders').delete().eq('id', riderId)
  if (error) throw new Error(errorMessage(error))
}
