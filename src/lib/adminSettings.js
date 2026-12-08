// Platform-wide CMS defaults. Edited in Admin Studio and stored under byom.admin.v1.
export const DEFAULT_ADMIN_SETTINGS = {
  appSubtitle: 'Powered by Pianoland',
  loginHeadline: 'Welcome back to B.Y.O.M',
  loginTagline: 'Be Your Own Manager. Bookings, media and brand deals in one place.',
  welcomeBanner: 'Welcome to B.Y.O.M. Keep your card, gigs and invoices up to date.',
  supportEmail: 'support@pianoland.co.za',
  defaultCurrency: 'ZAR',
  announcement: { enabled: false, text: '', link: '' },
  toggles: {
    allowSignups: true,
    requireApproval: true,
    publicCards: true,
    pdfExports: true,
  },
}

export const CURRENCY_OPTIONS = ['ZAR', 'USD']

export const BROADCAST_CATEGORIES = ['Product News', 'Promo', 'Account Notice', 'Event']

export const AUDIENCE_OPTIONS = [
  { value: 'all', label: 'All approved users' },
  { value: 'dj', label: 'Artist / DJs only' },
  { value: 'influencer', label: 'Influencers only' },
  { value: 'verified', label: 'Verified accounts only' },
  { value: 'user', label: 'One specific user' },
]

export const EMPTY_VENUE_FORM = { name: '', city: '', type: 'Club', note: '', link: '' }
export const EMPTY_BRAND_FORM = { name: '', category: 'Lifestyle', note: '', link: '' }

export function mergeAdminSettings(saved = {}) {
  return {
    ...DEFAULT_ADMIN_SETTINGS,
    ...saved,
    announcement: { ...DEFAULT_ADMIN_SETTINGS.announcement, ...saved.announcement },
    toggles: { ...DEFAULT_ADMIN_SETTINGS.toggles, ...saved.toggles },
  }
}
