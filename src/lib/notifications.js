import { addDays, startOfToday, toIsoDate } from './format'

export const BOOKING_FILTERS = ['All', 'Unread', 'Accepted', 'Archived']
export const UPDATE_CATEGORIES = ['App Update', 'Pianoland', 'Account']

const DATE_FORMAT = { day: 'numeric', month: 'short', year: 'numeric' }

export const isoInDays = (offset) => toIsoDate(addDays(startOfToday(), offset))
export const hoursAgo = (hours) => new Date(Date.now() - hours * 3600_000).toISOString()

export function formatEventDate(iso) {
  if (!iso) return 'Date not set'
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-ZA', DATE_FORMAT)
}

export function formatTimestamp(iso) {
  return new Date(iso).toLocaleString('en-ZA', { ...DATE_FORMAT, hour: '2-digit', minute: '2-digit' })
}

export function buildReplyMailto(inquiry) {
  const subject = `Re: ${inquiry.eventName || 'Your booking enquiry'}`
  const body = `Hi ${inquiry.clientName},\n\nThanks for your enquiry about ${inquiry.eventName || 'the booking'} on ${formatEventDate(inquiry.eventDate)}.\n\n`
  return `mailto:${inquiry.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
