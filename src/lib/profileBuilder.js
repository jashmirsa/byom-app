import { DEFAULT_LINKS, SOCIAL_LINK_FIELDS } from './brandKit'

// One builder page holds the profile, card, brand assets and press kit. Sections are addressed with ?section=.
export const BUILDER_PATH = '/media/press-kit'

export const BUILDER_SECTIONS = [
  { id: 'visuals', label: 'Visuals & Brand Assets' },
  { id: 'identity', label: 'Identity & Contact' },
  { id: 'links', label: 'Social & Links' },
  { id: 'epk', label: 'EPK & Share' },
]

// Identity fields stored on the profile. Each one is mirrored into the press kit when saved.
const TEXT_FIELDS = ['displayName', 'username', 'tagline', 'bio', 'location', 'bookingEmail', 'phone', 'defaultCurrency']

export function isFilled(value) {
  return String(value ?? '').trim().length > 0
}

// Link into the builder. `from` lets the builder show a way back to the page that opened it.
export function builderLink(section = 'identity', from = '') {
  const params = new URLSearchParams({ section })
  if (from) params.set('from', from)
  return `${BUILDER_PATH}?${params.toString()}`
}

// Identity draft as stored on the profile. Links and genres are copied so edits never mutate saved objects.
export function toIdentityDraft(brandKit) {
  return {
    ...Object.fromEntries(TEXT_FIELDS.map((key) => [key, brandKit[key] ?? ''])),
    genres: [...(brandKit.genres ?? [])],
    links: { ...DEFAULT_LINKS, ...(brandKit.links ?? {}) },
  }
}

// Fills blank profile fields from the press kit, so details saved only there before the merge still show up.
// The builder marks the form unsaved until the values are written to the profile.
export function withPressKitFallback(draft, pressKit, role) {
  const press = pressKit ?? {}
  const fill = (value, fallback) => (isFilled(value) ? value : (fallback ?? ''))
  return {
    ...draft,
    displayName: fill(draft.displayName, press.displayName),
    tagline: fill(draft.tagline, press.tagline),
    location: fill(draft.location, press.location),
    bookingEmail: fill(draft.bookingEmail, press.bookingEmail),
    bio: fill(draft.bio, press.fullBio),
    genres: draft.genres.length > 0 ? draft.genres : [...(press.tags?.[role] ?? [])],
    links: Object.fromEntries(Object.keys(DEFAULT_LINKS).map((key) => [key, fill(draft.links[key], press.links?.[key])])),
  }
}

// Readiness steps for the setup banner and the card snapshot. Each step links to its builder section.
export function getSetupSteps(brandKit, pressKit) {
  const linkValues = SOCIAL_LINK_FIELDS.map((field) => brandKit.links?.[field.key])
  const steps = [
    { id: 'visuals', label: 'Profile photo', done: isFilled(brandKit.profilePicture) },
    {
      id: 'identity',
      label: 'Basic info & username',
      done: isFilled(brandKit.displayName) && isFilled(brandKit.username),
    },
    { id: 'links', label: 'Social links', done: linkValues.some(isFilled) },
    {
      id: 'epk',
      label: 'Bio & EPK',
      done: isFilled(brandKit.username) && (isFilled(brandKit.bio) || isFilled(pressKit?.fullBio)),
    },
  ]
  const completed = steps.filter((step) => step.done).length
  return {
    steps: steps.map((step) => ({ ...step, to: builderLink(step.id) })),
    completed,
    percent: Math.round((completed / steps.length) * 100),
  }
}
