import { formatMoney, parseIsoDate, startOfToday, toZar } from './format'

export const GIG_STATUSES = ['Confirmed', 'Pending', 'Deposit Paid']
export const GIG_FILTERS = ['All', 'Upcoming', 'Past', ...GIG_STATUSES]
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

// True once the gig's start time (local) has passed. A gig without a time counts as passed at the end of its day.
export function hasGigPassed(gig, now = new Date()) {
  if (!gig.date) return false
  return new Date(`${gig.date}T${gig.time || '23:59'}`) <= now
}

export function matchesGigFilter(gig, filter, today = startOfToday()) {
  if (filter === 'Upcoming') return !isPastGig(gig, today)
  if (filter === 'Past') return isPastGig(gig, today)
  if (GIG_STATUSES.includes(filter)) return gig.status === filter
  return true
}

export function sortGigs(gigs) {
  return [...gigs].sort((a, b) => {
    const byDate = a.date.localeCompare(b.date)
    return byDate !== 0 ? byDate : (a.time || '').localeCompare(b.time || '')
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
