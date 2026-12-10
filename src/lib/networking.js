import { addDays, startOfToday, toIsoDate, parseIsoDate } from './format'
import { toHref } from './media'

export const VENUE_TYPES = ['Club', 'Lounge', 'Festival', 'Rooftop']
export const VENUE_FILTERS = ['All', ...VENUE_TYPES]
export const VENUE_STATUSES = ['To Scout', 'Contacted', 'In Talks', 'Booked']
export const CAMPAIGN_PLATFORMS = ['Instagram', 'TikTok', 'YouTube', 'X']
export const POST_STATUSES = ['Idea', 'Drafted', 'Scheduled', 'Posted']
export const VAULT_KINDS = ['Caption', 'Hashtags', 'Link']
export const BRAND_CATEGORIES = ['Audio', 'Beverage', 'Fashion', 'Hospitality', 'Lifestyle', 'Tech', 'Other']
export const BRAND_STATUSES = ['Lead', 'Pitched', 'Follow-Up Due', 'Negotiating', 'Confirmed', 'Passed']
export const BRAND_FILTERS = ['All', 'Lead', 'Pitched', 'Follow-Up Due', 'Negotiating', 'Confirmed']
export const PITCH_TYPES = [
  { value: 'venue', label: 'Venue Booking Pitch' },
  { value: 'brand', label: 'Brand Sponsorship Pitch' },
  { value: 'festival', label: 'Festival Submission' },
  { value: 'dm', label: 'DM Cold Outreach' },
]

const WEEK_START_MONDAY = 1

export function isOverdue(isoDate) {
  return Boolean(isoDate) && parseIsoDate(isoDate) < startOfToday()
}

export function checklistPercent(items) {
  if (items.length === 0) return 0
  return Math.round((items.filter((item) => item.done).length / items.length) * 100)
}

export function mailtoHref(email, subject = '', body = '') {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

// Builds a six-week grid (Monday first) so the calendar always has full rows.
export function buildMonthGrid(year, month) {
  const first = new Date(year, month, 1)
  const offset = (first.getDay() + 7 - WEEK_START_MONDAY) % 7
  const start = addDays(first, -offset)
  return Array.from({ length: 42 }, (_, index) => {
    const date = addDays(start, index)
    return { iso: toIsoDate(date), day: date.getDate(), inMonth: date.getMonth() === month }
  })
}

// Pulls artist details from the Press Kit so pitches stay in sync with the media kit.
export function buildArtistProfile({ isDJ, pressKit }) {
  const role = isDJ ? 'dj' : 'influencer'
  return {
    artist: pressKit.displayName || '',
    tagline: pressKit.tagline || '',
    bio: pressKit.shortBio || pressKit.fullBio || '',
    highlights: (pressKit.highlights?.[role] ?? []).map((item) => `${item.value} ${item.label}`).join(', '),
    bookingEmail: pressKit.bookingEmail || '',
    kitLink: pressKit.links?.website ? toHref(pressKit.links.website) : '',
  }
}

// Returns the subject and body for a pitch type; empty kit links are omitted.
export function buildPitch(pitchType, ctx) {
  const to = ctx.recipientName || 'there'
  const company = ctx.company || 'your team'
  const intro = `I'm ${ctx.artist}, ${ctx.tagline}. ${ctx.bio}`
  const highlights = ctx.highlights ? `Recent highlights: ${ctx.highlights}.` : ''
  const kit = ctx.kitLink ? `Press kit: ${ctx.kitLink}` : ''
  const signoff = `Thanks,\n${ctx.artist}${ctx.bookingEmail ? `\n${ctx.bookingEmail}` : ''}`
  const join = (...parts) => parts.filter(Boolean).join('\n\n')

  if (pitchType === 'brand') {
    return {
      subject: `Partnership idea: ${ctx.artist} x ${company}`,
      body: join(
        `Hi ${to},`,
        intro,
        `I see a natural fit between ${company} and my audience, and I would love to explore a sponsored collaboration.`,
        highlights,
        kit,
        signoff,
      ),
    }
  }
  if (pitchType === 'festival') {
    return {
      subject: `Festival submission: ${ctx.artist}`,
      body: join(`Hi ${to},`, intro, `I would like to be considered for the ${company} lineup.`, highlights, kit, signoff),
    }
  }
  if (pitchType === 'dm') {
    return {
      subject: '',
      body: join(`Hi ${to}! ${intro}`, 'Would you be open to a quick chat about working together?', kit),
    }
  }
  return {
    subject: `Booking enquiry: ${ctx.artist} for ${company}`,
    body: join(`Hi ${to},`, intro, `I would love to play at ${company}. Let me know if you have a date open.`, highlights, kit, signoff),
  }
}
