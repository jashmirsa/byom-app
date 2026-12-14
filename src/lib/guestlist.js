import { supabase } from './supabase'
import { newId, uploadIfDataUrl } from './sync'
import { readImageFile } from './brandAssets'
import { errorMessage } from './persistRows'
import { COMPLETED_STATUS, formatGigDate, formatGigTimeRange, isCancelledGig, isPastGig } from './bookings'
import { startOfToday } from './format'
import { normalizePassDefaults, PASS_FOOTER_NOTE_MAX, PASS_HEADER_LABEL_MAX, PASS_THEME_OPTIONS } from './appConfig'

export const PASS_TIERS = ['Guestlist', 'VIP', 'Backstage']
export const GUEST_STATUSES = ['Pending', 'Sent', 'Checked In']
export const MAX_PLUS_ONES = 20

// Excludes look-alike characters (0/O, 1/I) so codes read cleanly from a phone screen or a door list.
const PASS_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const PASS_CODE_LENGTH = 10
const UNIQUE_VIOLATION = '23505'
const MAX_CODE_ATTEMPTS = 5
const ROSTER_EMAIL_INDEX = 'guestlist_entries_gig_email_key'
const BIN_EMAIL_INDEX = 'guestlist_contacts_user_email_key'

export const MERGE_TAGS = ['guest_name', 'event_name', 'venue', 'date', 'set_time']

export const DEFAULT_TEMPLATE = {
  subjectLine: "You're on the guestlist for {{event_name}}",
  headingText: 'Hi {{guest_name}},',
  bodyMessage: "Your pass for {{event_name}} at {{venue}} on {{date}} ({{set_time}}) is below. Show the pass code at the door.",
  footerNote: 'Arrive before the set starts and present this pass at the door.',
}

// Blank or whitespace-only copy falls back to the default, so an empty database string never reaches the email.
function pickCopy(value, fallback) {
  return typeof value === 'string' && value.trim() ? value : fallback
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

// Only today and future gigs can take guests. Sorted nearest first; a missing time sorts before a set time on the same day.
export function selectableGigs(gigs, today = startOfToday()) {
  return (gigs ?? [])
    .filter((gig) => gig.date && gig.status !== COMPLETED_STATUS && !isCancelledGig(gig) && !isPastGig(gig, today))
    .sort((a, b) => `${a.date} ${a.time ?? ''}`.localeCompare(`${b.date} ${b.time ?? ''}`))
}

// A null override means "use the admin default". An empty footer or header means "hide that element".
export function resolvePassStyle(override, defaults) {
  const base = normalizePassDefaults(defaults)
  const theme = PASS_THEME_OPTIONS.some((option) => option.id === override?.theme) ? override.theme : base.theme
  return {
    theme,
    headerLabel: typeof override?.headerLabel === 'string' ? override.headerLabel : base.headerLabel,
    footerNote: typeof override?.footerNote === 'string' ? override.footerNote : base.footerNote,
  }
}

// Ticket serial is the guest's position on the gig's roster, e.g. 001.
export function guestSerial(roster, entry) {
  const index = roster.findIndex((item) => item.id === entry.id)
  return String(index + 1).padStart(3, '0')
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

const EMPTY_PASS_OVERRIDE = { theme: null, headerLabel: null, footerNote: null }

// Pass overrides are null until the user saves them, so the admin default applies.
function fromTemplateRow(row) {
  if (!row) return { ...DEFAULT_TEMPLATE, passOverride: { ...EMPTY_PASS_OVERRIDE } }
  return {
    subjectLine: pickCopy(row.subject_line, DEFAULT_TEMPLATE.subjectLine),
    headingText: pickCopy(row.heading_text, DEFAULT_TEMPLATE.headingText),
    bodyMessage: pickCopy(row.body_message, DEFAULT_TEMPLATE.bodyMessage),
    footerNote: pickCopy(row.footer_note, DEFAULT_TEMPLATE.footerNote),
    passOverride: {
      theme: row.pass_theme ?? null,
      headerLabel: row.pass_header_label ?? null,
      footerNote: row.pass_footer_note ?? null,
    },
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
        guest_email: normaliseEmail(fields.guestEmail),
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
    if (String(error.message).includes(ROSTER_EMAIL_INDEX)) throw new Error("That guest is already on this gig's guestlist.")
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
      subject_line: pickCopy(template.subjectLine, DEFAULT_TEMPLATE.subjectLine),
      heading_text: pickCopy(template.headingText, DEFAULT_TEMPLATE.headingText),
      body_message: pickCopy(template.bodyMessage, DEFAULT_TEMPLATE.bodyMessage),
      footer_note: pickCopy(template.footerNote, DEFAULT_TEMPLATE.footerNote),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  )
  if (error) throw new Error(errorMessage(error))
}

// Saves only the user's pass overrides. Email copy is written only when the row is new, so existing text is never overwritten.
export async function saveGuestlistPassOverride(userId, override) {
  const { data: existing, error: readError } = await supabase
    .from('guestlist_templates')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle()
  if (readError) throw new Error(errorMessage(readError))
  const defaultCopy = existing
    ? {}
    : {
        subject_line: DEFAULT_TEMPLATE.subjectLine,
        heading_text: DEFAULT_TEMPLATE.headingText,
        body_message: DEFAULT_TEMPLATE.bodyMessage,
        footer_note: DEFAULT_TEMPLATE.footerNote,
      }
  const { error } = await supabase.from('guestlist_templates').upsert(
    {
      user_id: userId,
      ...defaultCopy,
      pass_theme: override.theme ?? null,
      pass_header_label: typeof override.headerLabel === 'string' ? override.headerLabel.trim().slice(0, PASS_HEADER_LABEL_MAX) : null,
      pass_footer_note: typeof override.footerNote === 'string' ? override.footerNote.trim().slice(0, PASS_FOOTER_NOTE_MAX) : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  )
  if (error) throw new Error(errorMessage(error))
}

// ---- Guestlist Bin: saved guest directory ----

const normalise = (value) => String(value ?? '').trim().toLowerCase()
// Emails are stored and compared in one form so a guest never gets a second profile.
export const normaliseEmail = normalise

const clampPlusOnes = (value) => Math.min(MAX_PLUS_ONES, Math.max(0, Number(value) || 0))

// Unique-index violations get a readable message; other errors keep their usual text.
function duplicateSafeMessage(error, constraint, message) {
  return error?.code === UNIQUE_VIOLATION && String(error.message).includes(constraint) ? message : errorMessage(error)
}

// Unknown or legacy tier strings fall back to Guestlist so a bin row always maps to a valid pass tier.
export function normaliseTier(tier) {
  return PASS_TIERS.find((option) => normalise(option) === normalise(tier)) ?? 'Guestlist'
}

function fromBinRow(row) {
  return {
    id: row.id,
    fullName: row.full_name ?? '',
    email: normaliseEmail(row.email),
    phone: row.phone_handle ?? '',
    defaultTier: normaliseTier(row.default_tier),
    defaultPlusOnes: clampPlusOnes(row.default_plus_ones),
    notes: row.notes ?? '',
    lastInvitedAt: row.last_invited_at ?? null,
  }
}

// Keeps the first saved contact per email. Guests without an email are never merged.
export function dedupeBinByEmail(contacts) {
  const seen = new Set()
  return contacts.filter((contact) => {
    const email = normaliseEmail(contact.email)
    if (!email) return true
    if (seen.has(email)) return false
    seen.add(email)
    return true
  })
}

// Email is the identity when present; a guest without an email is matched by name among other email-less guests.
export function findBinMatch(bin, guest) {
  const email = normalise(guest.email)
  if (email) return bin.find((contact) => normalise(contact.email) === email) ?? null
  const name = normalise(guest.fullName)
  return bin.find((contact) => !normalise(contact.email) && normalise(contact.fullName) === name) ?? null
}

// True when this bin contact already has a guest on the gig's roster.
export function isOnRoster(contact, roster) {
  const email = normalise(contact.email)
  const name = normalise(contact.fullName)
  return roster.some((entry) => (email ? normalise(entry.guestEmail) === email : normalise(entry.guestName) === name))
}

export async function fetchGuestlistBin(userId) {
  const { data, error } = await supabase
    .from('guestlist_contacts')
    .select('*')
    .eq('user_id', userId)
    .order('full_name', { ascending: true })
  if (error) throw new Error(errorMessage(error))
  return dedupeBinByEmail((data ?? []).map(fromBinRow))
}

async function findContactByEmail(userId, email) {
  const { data, error } = await supabase
    .from('guestlist_contacts')
    .select('*')
    .eq('user_id', userId)
    .eq('email', email)
    .maybeSingle()
  if (error) throw new Error(errorMessage(error))
  return data ? fromBinRow(data) : null
}

// Upserts by normalised email, looked up in the database so stale local state cannot create a duplicate. Blank phone keeps the saved value.
export async function saveGuestToBin(userId, guest, bin) {
  const email = normaliseEmail(guest.email)
  const match = email ? await findContactByEmail(userId, email) : findBinMatch(bin, guest)
  const fields = {
    full_name: guest.fullName.trim(),
    email,
    phone_handle: guest.phone.trim() || match?.phone || '',
    default_tier: normaliseTier(guest.passTier),
    default_plus_ones: clampPlusOnes(guest.plusOnes),
  }
  const query = match
    ? supabase.from('guestlist_contacts').update(fields).eq('id', match.id)
    : supabase.from('guestlist_contacts').insert({ ...fields, user_id: userId })
  const { data, error } = await query.select('*').single()
  if (error) throw new Error(duplicateSafeMessage(error, BIN_EMAIL_INDEX, 'That email is already saved in your Guestlist Bin.'))
  return fromBinRow(data)
}

export async function updateGuestlistContact(contactId, fields) {
  const { data, error } = await supabase
    .from('guestlist_contacts')
    .update({
      full_name: fields.fullName.trim(),
      email: normaliseEmail(fields.email),
      phone_handle: fields.phone.trim(),
      default_tier: normaliseTier(fields.defaultTier),
      default_plus_ones: clampPlusOnes(fields.defaultPlusOnes),
      notes: fields.notes.trim(),
    })
    .eq('id', contactId)
    .select('*')
    .single()
  if (error) throw new Error(duplicateSafeMessage(error, BIN_EMAIL_INDEX, 'Another saved guest already uses that email.'))
  return fromBinRow(data)
}

export async function deleteGuestlistContact(contactId) {
  const { error } = await supabase.from('guestlist_contacts').delete().eq('id', contactId)
  if (error) throw new Error(errorMessage(error))
}

export async function markBinContactsInvited(contactIds, invitedAt = new Date().toISOString()) {
  if (!contactIds.length) return
  const { error } = await supabase.from('guestlist_contacts').update({ last_invited_at: invitedAt }).in('id', contactIds)
  if (error) throw new Error(errorMessage(error))
}

// Stores a venue logo in the user's media bucket and returns its public URL ('' if the upload fails).
export async function uploadVenueLogo(file, userId) {
  const dataUrl = await readImageFile(file, { maxDimension: 600, outputType: 'image/png', quality: 0.92 })
  const url = await uploadIfDataUrl(dataUrl, `${userId}/guestlist/venue-${newId()}.png`, { maxDimension: 600 })
  if (!url) throw new Error('Venue logo upload failed. Try a smaller image.')
  return url
}
