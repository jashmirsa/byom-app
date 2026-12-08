import { profile } from '../data/mockData'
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

// Seed dates are relative so the mock schedule stays current.
const at = (offset) => toIsoDate(addDays(startOfToday(), offset))

export const seedScoutedVenues = [
  { id: 'scout-1', name: 'The Glass House', city: 'Durban', type: 'Club', capacity: 450, email: 'bookings@glasshouse.example.com', phone: '+27 31 555 0210', instagram: '@theglasshouse.dbn', status: 'To Scout', notes: 'Thursday deep house nights. Ask for Nomsa.' },
  { id: 'scout-2', name: 'Vinyl Yard', city: 'Johannesburg', type: 'Lounge', capacity: 180, email: 'hello@vinylyard.example.com', phone: '+27 11 555 0233', instagram: '@vinylyard.jhb', status: 'Contacted', notes: 'Replied to first DM. Wants a demo mix.' },
  { id: 'scout-3', name: 'Sundowner Rooftop', city: 'Cape Town', type: 'Rooftop', capacity: 300, email: 'events@sundowner.example.com', phone: '+27 21 555 0148', instagram: '@sundowner.rooftop', status: 'In Talks', notes: 'Summer sundowner series. Fee discussion pending.' },
  { id: 'scout-4', name: 'Sound Lab', city: 'Lagos', type: 'Club', capacity: 600, email: 'booking@soundlab.example.ng', phone: '+234 1 555 0172', instagram: '@soundlab.lagos', status: 'To Scout', notes: 'Afro-house focus. Check the opening slot policy.' },
  { id: 'scout-5', name: 'Nairobi Kiln', city: 'Nairobi', type: 'Club', capacity: 350, email: 'info@nairobikiln.example.ke', phone: '+254 20 555 0116', instagram: '@nairobikiln', status: 'Booked', notes: 'March residency night confirmed.' },
  { id: 'scout-6', name: 'Sea Roots Festival', city: 'Cape Town', type: 'Festival', capacity: 5000, email: 'artists@searoots.example.com', phone: '+27 21 555 0190', instagram: '@searootsfest', status: 'To Scout', notes: 'Open call closes in February.' },
  { id: 'scout-7', name: 'Kin Rooftop', city: 'London', type: 'Rooftop', capacity: 220, email: 'bookings@kinrooftop.example.co.uk', phone: '+44 20 555 0144', instagram: '@kinrooftop', status: 'Contacted', notes: 'Wants a deep set in the spring.' },
  { id: 'scout-8', name: 'Blue Hour Lounge', city: 'Durban', type: 'Lounge', capacity: 120, email: 'hello@bluehour.example.com', phone: '+27 31 555 0255', instagram: '@bluehour.dbn', status: 'To Scout', notes: '' },
]

export const seedSocialCampaigns = [
  {
    id: 'campaign-1',
    title: 'New Release Rollout',
    platform: 'Instagram',
    targetDate: at(14),
    checklist: [
      { id: 'step-1', label: 'Teaser reel (15s)', done: true },
      { id: 'step-2', label: 'Release announcement carousel', done: true },
      { id: 'step-3', label: 'Pre-save link in bio', done: false },
      { id: 'step-4', label: 'Launch day stories', done: false },
      { id: 'step-5', label: 'Thank-you post and mix', done: false },
    ],
  },
  {
    id: 'campaign-2',
    title: 'December Gig Promo',
    platform: 'TikTok',
    targetDate: at(30),
    checklist: [
      { id: 'step-6', label: 'Venue poster design', done: true },
      { id: 'step-7', label: 'Lineup reveal video', done: false },
      { id: 'step-8', label: 'Ticket link in bio', done: false },
      { id: 'step-9', label: 'Day-of countdown stories', done: false },
    ],
  },
]

export const seedContentCalendar = [
  { id: 'post-1', date: at(-2), title: 'Winter opening recap', platform: 'Instagram', status: 'Posted' },
  { id: 'post-2', date: at(1), title: 'Friday session teaser', platform: 'Instagram', status: 'Scheduled' },
  { id: 'post-3', date: at(4), title: 'Behind the decks clip', platform: 'TikTok', status: 'Drafted' },
  { id: 'post-4', date: at(7), title: 'New mix drop', platform: 'YouTube', status: 'Idea' },
]

export const seedContentVault = [
  { id: 'vault-1', kind: 'Caption', title: 'Gig day caption', value: 'Doors open at 21:00. Deep house, warm room, zero distractions. Tickets in bio.', tags: ['gig', 'promo'] },
  { id: 'vault-2', kind: 'Hashtags', title: 'Afro-house tags', value: '#afrohouse #deephouse #durbanmusic #djlife', tags: ['hashtags'] },
  { id: 'vault-3', kind: 'Link', title: 'Latest mix', value: 'https://example.com/latest-mix', tags: ['mix'] },
]

export const seedBrandCrm = [
  { id: 'brand-1', brandName: 'Northwind Audio', category: 'Audio', contactName: 'Tara Moodley', email: 'partnerships@northwind.example.com', instagram: '@northwindaudio', status: 'Negotiating', followUpDate: at(2), dealValue: 6500, dealCurrency: 'ZAR', notes: 'Headphones launch. Two Reels and one Story.' },
  { id: 'brand-2', brandName: 'Ruby Roast Coffee', category: 'Beverage', contactName: 'Kayla Stone', email: 'hello@rubyroast.example.com', instagram: '@rubyroastco', status: 'Pitched', followUpDate: at(-1), dealValue: 4000, dealCurrency: 'ZAR', notes: 'Morning routine series. Waiting on brief.' },
  { id: 'brand-3', brandName: 'Atlas Sneakers', category: 'Fashion', contactName: 'Marcus Lee', email: 'collabs@atlas.example.com', instagram: '@atlassneakers', status: 'Follow-Up Due', followUpDate: at(-3), dealValue: 9500, dealCurrency: 'ZAR', notes: 'Summer drop. One YouTube integration.' },
  { id: 'brand-4', brandName: 'Skyline Spirits', category: 'Beverage', contactName: 'Ayo Mensah', email: '', instagram: '@skylinespirits', status: 'Lead', followUpDate: '', dealValue: 0, dealCurrency: 'ZAR', notes: '' },
  { id: 'brand-5', brandName: 'Kairo Earbuds', category: 'Tech', contactName: 'Priya Naidoo', email: 'brand@kairo.example.com', instagram: '@kairoaudio', status: 'Confirmed', followUpDate: '', dealValue: 12000, dealCurrency: 'ZAR', notes: 'Signed. Deliverables in June.' },
]

export const seedSavedPitches = [
  {
    id: 'pitch-1',
    pitchType: 'venue',
    recipientName: 'Events team',
    recipientEmail: 'events@sundowner.example.com',
    linkedTo: { kind: 'venue', id: 'scout-3', name: 'Sundowner Rooftop' },
    subject: 'Booking enquiry: Jashmir for Sundowner Rooftop',
    body: 'Hi Events team,\n\nI would love to play a summer sundowner set with you.',
    savedAt: at(-1),
  },
]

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
  const artist = pressKit.displayName || profile.name
  return {
    artist,
    tagline: pressKit.tagline || (isDJ ? profile.tagline.dj : profile.tagline.influencer),
    bio: pressKit.shortBio || pressKit.fullBio || profile.bio,
    highlights: (pressKit.highlights?.[role] ?? []).map((item) => `${item.value} ${item.label}`).join(', '),
    bookingEmail: pressKit.bookingEmail || profile.email,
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
