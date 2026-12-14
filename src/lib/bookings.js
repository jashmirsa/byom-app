import { formatMoney, parseIsoDate, startOfToday, toIsoDate, toZar } from './format'

export const GIG_STATUSES = ['Confirmed', 'Pending', 'Deposit Paid']
// Set only by cancelling a gig (and cleared by restoring it), so it is kept out of GIG_STATUSES and the manual status picker.
export const CANCELLED_STATUS = 'Cancelled'
// Status a restored gig returns to; the previous status is not remembered.
export const RESTORED_STATUS = 'Pending'
export const CANCELLATION_REASON_MAX_LENGTH = 500
export const GIG_FILTERS = ['All', 'Upcoming', 'Past', ...GIG_STATUSES, CANCELLED_STATUS]
export const CURRENCIES = ['ZAR', 'USD']
export const CONTACT_TYPES = ['Club', 'Festival', 'Promoter']

export const isPromoter = (contact) => contact.type === 'Promoter'

const CURRENCY_SIGNS = [
  ['$', 'USD'],
  ['€', 'EUR'],
  ['£', 'GBP'],
]

// Reads "$5,000", "R 10 000" or 5000 into { fee, currency }; a symbol overrides the fallback currency.
export function parseBudget(raw, fallbackCurrency = 'ZAR') {
  const text = String(raw ?? '')
  const sign = CURRENCY_SIGNS.find(([symbol]) => text.includes(symbol))
  const fee = Number(text.replace(/[^0-9.]/g, '')) || 0
  return { fee, currency: sign?.[1] ?? (fallbackCurrency || 'ZAR') }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const EMAIL_IN_TEXT = /[^\s@]+@[^\s@]+\.[^\s@]+/

export function isValidEmail(value) {
  return EMAIL_PATTERN.test(value)
}

// Splits a legacy "phone or email" value so older saved gigs keep their details.
export function splitPromoterContact(raw = '') {
  const email = raw.match(EMAIL_IN_TEXT)?.[0] ?? ''
  const phone = raw.replace(email, '').replace(/[,;|/]+/g, ' ').trim()
  return { promoterPhone: phone, promoterEmail: email }
}

export function isPastGig(gig, today = startOfToday()) {
  return parseIsoDate(gig.date) < today
}

// Stored once a gig's start time has passed; kept out of GIG_STATUSES so it is not offered as a filter or reminder state.
export const COMPLETED_STATUS = 'Completed'

// Formats "HH:MM" values; anything that is not a valid clock time is ignored.
const TIME_PATTERN = /^(\d{1,2}):(\d{2})/
const toClock = (value) => {
  const match = TIME_PATTERN.exec(String(value ?? '').trim())
  if (!match) return ''
  return `${match[1].padStart(2, '0')}:${match[2]}`
}

// Start/end range shown as "HH:MM – HH:MM". Legacy gigs with only a start time show that alone.
export function formatGigTimeRange(gig) {
  const start = toClock(gig.time)
  const end = toClock(gig.endTime)
  if (start && end) return `${start} – ${end}`
  return start || ''
}

// The gig ends at its end time; an end time at or before the start falls on the next day (e.g. 23:00 – 00:30).
export function getGigEndDate(gig) {
  const start = toClock(gig.time) || '23:59'
  const end = toClock(gig.endTime)
  if (!gig.date) return null
  if (!end) return new Date(`${gig.date}T${start}`)
  const endDate = new Date(`${gig.date}T${end}`)
  if (end <= start) endDate.setDate(endDate.getDate() + 1)
  return endDate
}

// True once the gig has ended (or its start time has passed when no end time is set).
// A gig without a time counts as passed at the end of its day.
export function hasGigPassed(gig, now = new Date()) {
  const endDate = getGigEndDate(gig)
  return endDate ? endDate <= now : false
}

export const isCancelledGig = (gig) => gig.status === CANCELLED_STATUS

// Only the gig's owner or an admin may cancel or restore it. The database policies enforce the same rule.
export function canManageGig(gig, user) {
  if (!user) return false
  return user.role === 'admin' || gig.ownerId === user.id
}

export function matchesGigFilter(gig, filter, today = startOfToday()) {
  if (filter === 'Upcoming') return !isPastGig(gig, today)
  if (filter === 'Past') return isPastGig(gig, today)
  if (filter === CANCELLED_STATUS) return isCancelledGig(gig)
  if (GIG_STATUSES.includes(filter)) return gig.status === filter
  return true
}

// Cancelled gigs sort to the bottom; date and time order is kept within the active and cancelled groups.
export function sortGigs(gigs) {
  return [...gigs].sort((a, b) => {
    const byCancelled = Number(isCancelledGig(a)) - Number(isCancelledGig(b))
    if (byCancelled !== 0) return byCancelled
    const byDate = a.date.localeCompare(b.date)
    return byDate !== 0 ? byDate : (a.time || '').localeCompare(b.time || '')
  })
}

const MINUTES_PER_DAY = 24 * 60
// Sets starting before 06:00 are treated as the late night of the same event date, so they sort after the evening sets.
const POST_MIDNIGHT_CUTOFF = 6 * 60
export const MIN_SET_BUFFER_MINUTES = 30

function parseClockMinutes(value) {
  const match = TIME_PATTERN.exec(String(value ?? '').trim())
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null
  return hours * 60 + minutes
}

function formatDuration(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours && minutes) return `${hours}h ${minutes}m`
  return hours ? `${hours}h` : `${minutes}m`
}

function formatClockFromAbsolute(absMinutes) {
  const wrapped = ((absMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
  const hours = String(Math.floor(wrapped / 60)).padStart(2, '0')
  const minutes = String(wrapped % 60).padStart(2, '0')
  return `${hours}:${minutes}`
}

// Overall window from the first set's start to the last set's end, e.g. 19:00 – 01:00.
function buildItineraryWindow(stops) {
  const starts = stops.map((stop) => stop.startAbs).filter((value) => value !== null)
  if (!starts.length) return null
  const ends = stops.map((stop) => stop.endAbs ?? stop.startAbs).filter((value) => value !== null)
  const start = Math.min(...starts)
  const end = Math.max(...ends)
  return { start, end, label: `${formatClockFromAbsolute(start)} – ${formatClockFromAbsolute(end)}` }
}

function describeGap(gap) {
  if (gap < 0) return { tone: 'overlap', label: `Overlaps the next set by ${formatDuration(-gap)}` }
  if (gap === 0) return { tone: 'tight', label: 'No buffer before the next set' }
  if (gap < MIN_SET_BUFFER_MINUTES) return { tone: 'tight', label: `Only ${formatDuration(gap)} before the next set` }
  return { tone: 'gap', label: `${formatDuration(gap)} gap between sets` }
}

// Groups upcoming gigs by date and returns an itinerary for every date with 2+ gigs, in date order.
// Each stop carries its set range, and the gap to the following set (null when either time is unknown).
export function buildSameDayItineraries(gigs, today = startOfToday()) {
  const byDate = new Map()
  for (const gig of gigs) {
    if (!gig.date || isPastGig(gig, today) || isCancelledGig(gig)) continue
    if (!byDate.has(gig.date)) byDate.set(gig.date, [])
    byDate.get(gig.date).push(gig)
  }

  return [...byDate.entries()]
    .filter(([, dayGigs]) => dayGigs.length >= 2)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, dayGigs]) => {
      const stops = dayGigs.map((gig) => {
        const startClock = parseClockMinutes(gig.time)
        const endClock = parseClockMinutes(gig.endTime)
        let startAbs = null
        let endAbs = null
        if (startClock !== null) {
          startAbs = startClock < POST_MIDNIGHT_CUTOFF ? startClock + MINUTES_PER_DAY : startClock
          // An end at or before the start falls on the next day (e.g. 23:00 – 00:30).
          if (endClock !== null && endClock !== startClock) {
            const duration = endClock > startClock ? endClock - startClock : endClock - startClock + MINUTES_PER_DAY
            endAbs = startAbs + duration
          }
        }
        return {
          id: gig.id,
          title: gig.eventName,
          venue: [gig.venue, gig.city].filter(Boolean).join(' · '),
          rangeLabel: formatGigTimeRange(gig),
          status: gig.status,
          startAbs,
          endAbs,
          gapToNext: null,
        }
      })

      stops.sort((a, b) => (a.startAbs ?? Infinity) - (b.startAbs ?? Infinity))
      stops.forEach((stop, index) => {
        const next = stops[index + 1]
        if (!next || stop.endAbs === null || next.startAbs === null) return
        stop.gapToNext = describeGap(next.startAbs - stop.endAbs)
      })

      return { date, isToday: date === toIsoDate(today), stops, window: buildItineraryWindow(stops) }
    })
}

export function formatGigFee(gig) {
  return formatMoney(toZar(gig.fee, gig.currency), gig.currency)
}

export function formatGigDate(isoDate, options = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) {
  return parseIsoDate(isoDate).toLocaleDateString('en-ZA', options)
}

// Strips spaces and punctuation so the number works in a tel: link.
export function toTelHref(phone) {
  return `tel:${phone.replace(/[^\d+]/g, '')}`
}

export const EMPTY_GIG = {
  eventName: '',
  venue: '',
  city: '',
  date: '',
  time: '',
  endTime: '',
  promoterName: '',
  promoterPhone: '',
  promoterEmail: '',
  fee: '',
  currency: 'ZAR',
  status: 'Pending',
  notes: '',
  flyerUrl: '',
}

export const EMPTY_CONTACT = {
  name: '',
  type: 'Club',
  city: '',
  phone: '',
  email: '',
  pastBookings: '0',
  notes: '',
  linkedIds: [],
}

export function toGigFormValues(gig) {
  return { ...EMPTY_GIG, ...gig, fee: String(gig.fee) }
}

export function validateGig(values) {
  const errors = {}
  if (!values.eventName.trim()) errors.eventName = 'Enter an event name.'
  if (!values.venue.trim()) errors.venue = 'Enter a venue.'
  if (!values.city.trim()) errors.city = 'Enter a city.'
  if (!values.date) errors.date = 'Choose a date.'
  if (values.time && values.endTime && values.time === values.endTime) {
    errors.endTime = 'End time must differ from the start time.'
  }
  const fee = Number(values.fee)
  if (values.fee === '' || Number.isNaN(fee) || fee < 0) errors.fee = 'Enter a fee of 0 or more.'
  if (values.promoterEmail && !isValidEmail(values.promoterEmail.trim())) {
    errors.promoterEmail = 'Enter a valid email address.'
  }
  return errors
}

export function validateContact(values) {
  const errors = {}
  if (!values.name.trim()) errors.name = 'Enter a name.'
  if (!values.city.trim()) errors.city = 'Enter a city.'
  return errors
}
