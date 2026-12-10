import { supabase } from './supabase'
import { newId, uploadIfDataUrl } from './sync'
import { readImageFile } from './brandAssets'
import { errorMessage } from './persistRows'
import { formatGigDate, formatGigTimeRange } from './bookings'

export const PASS_TIERS = ['Guestlist', 'VIP', 'Backstage']
export const GUEST_STATUSES = ['Pending', 'Sent', 'Checked In']
export const MAX_PLUS_ONES = 20

// Excludes look-alike characters (0/O, 1/I) so codes read cleanly from a phone screen or a door list.
const PASS_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const PASS_CODE_LENGTH = 10
const UNIQUE_VIOLATION = '23505'
const MAX_CODE_ATTEMPTS = 5

export const MERGE_TAGS = ['guest_name', 'event_name', 'venue', 'date', 'set_time']

export const DEFAULT_TEMPLATE = {
  subjectLine: "You're on the guestlist for {{event_name}}",
  headingText: 'Hi {{guest_name}},',
  bodyMessage: "Your pass for {{event_name}} at {{venue}} on {{date}} ({{set_time}}) is below. Show the pass code at the door.",
  footerNote: 'Arrive before the set starts and present this pass at the door.',
}

export function generatePassCode() {
  const bytes = new Uint8Array(PASS_CODE_LENGTH)
  globalThis.crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => PASS_CODE_ALPHABET[byte % PASS_CODE_ALPHABET.length]).join('')
}

// Replaces {{tag}} placeholders with values. Unknown tags stay as written so typos are visible in the preview.
export function renderMergeTags(text, values) {
  return String(text ?? '').replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (match, key) => {
    const value = values[key.toLowerCase()]
    return value === undefined || value === null ? match : String(value)
  })
}

export function toEventInfo(gig) {
  return {
    title: gig.eventName || '',
    venue: [gig.venue, gig.city].filter(Boolean).join(' · '),
    date: gig.date || '',
    timeRange: formatGigTimeRange(gig),
  }
}

export function buildMergeValues(entry, event) {
  return {
    guest_name: entry.guestName || 'Guest',
    event_name: event.title,
    venue: event.venue,
    date: event.date ? formatGigDate(event.date) : '',
    set_time: event.timeRange,
  }
}

function fromEntryRow(row) {
  return {
    id: row.id,
    gigId: row.gig_id,
    guestName: row.guest_name ?? '',
    guestEmail: row.guest_email ?? '',
    guestPhone: row.guest_phone ?? '',
    plusOnes: Number(row.plus_ones ?? 0),
    passTier: row.pass_tier || 'Guestlist',
    passCode: row.pass_code,
    venueLogoUrl: row.venue_logo_url ?? '',
    status: row.status || 'Pending',
    sentAt: row.sent_at ?? null,
    createdAt: row.created_at,
  }
}

function fromTemplateRow(row) {
  if (!row) return { ...DEFAULT_TEMPLATE }
  return {
    subjectLine: row.subject_line ?? '',
    headingText: row.heading_text ?? '',
    bodyMessage: row.body_message ?? '',
    footerNote: row.footer_note ?? '',
  }
}

export async function fetchGuestlistEntries(userId) {
  const { data, error } = await supabase
    .from('guestlist_entries')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
  if (error) throw new Error(errorMessage(error))
  return (data ?? []).map(fromEntryRow)
}

export async function fetchGuestlistTemplate(userId) {
  const { data, error } = await supabase
    .from('guestlist_templates')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw new Error(errorMessage(error))
  return fromTemplateRow(data)
}

// Pass codes are unique across the table, so a rare collision is retried with a fresh code.
export async function createGuestlistEntry(userId, gigId, fields) {
  let lastError = null
  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt += 1) {
    const { data, error } = await supabase
      .from('guestlist_entries')
      .insert({
        id: newId(),
        user_id: userId,
        gig_id: gigId,
        guest_name: fields.guestName,
        guest_email: fields.guestEmail,
        guest_phone: fields.guestPhone,
        plus_ones: fields.plusOnes,
        pass_tier: fields.passTier,
        pass_code: generatePassCode(),
        venue_logo_url: fields.venueLogoUrl ?? '',
        status: 'Pending',
      })
      .select('*')
      .single()
    if (!error) return fromEntryRow(data)
    if (error.code !== UNIQUE_VIOLATION) throw new Error(errorMessage(error))
    lastError = error
  }
  throw new Error(errorMessage(lastError))
}

export async function deleteGuestlistEntry(entryId) {
  const { error } = await supabase.from('guestlist_entries').delete().eq('id', entryId)
  if (error) throw new Error(errorMessage(error))
}

export async function markGuestlistEntriesSent(entryIds, sentAt = new Date().toISOString()) {
  if (!entryIds.length) return
  const { error } = await supabase
    .from('guestlist_entries')
    .update({ status: 'Sent', sent_at: sentAt })
    .in('id', entryIds)
  if (error) throw new Error(errorMessage(error))
}

export async function saveGuestlistTemplate(userId, template) {
  const { error } = await supabase.from('guestlist_templates').upsert(
    {
      user_id: userId,
      subject_line: template.subjectLine,
      heading_text: template.headingText,
      body_message: template.bodyMessage,
      footer_note: template.footerNote,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  )
  if (error) throw new Error(errorMessage(error))
}

// Stores a venue logo in the user's media bucket and returns its public URL ('' if the upload fails).
export async function uploadVenueLogo(file, userId) {
  const dataUrl = await readImageFile(file, { maxDimension: 600, outputType: 'image/png', quality: 0.92 })
  const url = await uploadIfDataUrl(dataUrl, `${userId}/guestlist/venue-${newId()}.png`, { maxDimension: 600 })
  if (!url) throw new Error('Venue logo upload failed. Try a smaller image.')
  return url
}
