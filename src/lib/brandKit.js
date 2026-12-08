import { profile } from '../data/mockData'

// Shared by Brand Kit, Press Kit, public cards and the admin card editor.
// Each key doubles as the platform id used by SocialPlatformIcon.
export const SOCIAL_LINK_FIELDS = [
  { key: 'instagram', label: 'Instagram', placeholder: 'instagram.com/yourname' },
  { key: 'tiktok', label: 'TikTok', placeholder: 'tiktok.com/@yourname' },
  { key: 'youtube', label: 'YouTube', placeholder: 'youtube.com/@yourname' },
  { key: 'spotify', label: 'Spotify', placeholder: 'open.spotify.com/artist/...' },
  { key: 'soundcloud', label: 'SoundCloud', placeholder: 'soundcloud.com/yourname' },
  { key: 'applemusic', label: 'Apple Music', placeholder: 'music.apple.com/artist/...' },
  { key: 'mixcloud', label: 'Mixcloud', placeholder: 'mixcloud.com/yourname' },
  { key: 'beatport', label: 'Beatport', placeholder: 'beatport.com/artist/yourname' },
  { key: 'x', label: 'X', placeholder: 'x.com/yourname' },
  { key: 'facebook', label: 'Facebook', placeholder: 'facebook.com/yourname' },
  { key: 'website', label: 'Website or portfolio', placeholder: 'yourname.com' },
]

export const DEFAULT_LINKS = Object.fromEntries(SOCIAL_LINK_FIELDS.map((field) => [field.key, '']))

export function createDefaultBrandKit() {
  return {
    displayName: profile.name,
    username: profile.username,
    tagline: profile.tagline.dj,
    bio: profile.bio,
    location: profile.location,
    bookingEmail: profile.email,
    phone: '',
    defaultCurrency: 'ZAR',
    profilePicture: '',
    coverPhoto: '',
    logo: '',
    links: { ...DEFAULT_LINKS },
  }
}

// Empty brand kit used when a new account is created (sign-up or admin).
export function createBlankBrandKit(overrides = {}) {
  return {
    displayName: '',
    username: '',
    tagline: '',
    bio: '',
    location: '',
    bookingEmail: '',
    phone: '',
    defaultCurrency: 'ZAR',
    profilePicture: '',
    coverPhoto: '',
    logo: '',
    links: { ...DEFAULT_LINKS },
    ...overrides,
  }
}

export const DEFAULT_CARD_VISIBILITY = {
  upcomingGigs: true,
  featuredMixes: true,
  pressKit: true,
  socialLinks: true,
  bookingForm: true,
  pressKitDownload: true,
  rateCardDownload: true,
}

export const CARD_VISIBILITY_LABELS = {
  upcomingGigs: 'Upcoming gigs count',
  featuredMixes: 'Featured YouTube mixes (DJ only)',
  pressKit: 'Press kit link',
  socialLinks: 'Social links',
  bookingForm: 'Booking form',
  pressKitDownload: 'Press Kit PDF Download',
  rateCardDownload: 'Rate Card Download',
}

export function normalizeSlug(value = '') {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
