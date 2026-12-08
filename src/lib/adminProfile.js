import { createDefaultAdminCard, normalizeAdminSlug } from './adminCard'

export const ADMIN_PROFILE_KEY = 'admin_profile'
export const ADMIN_DEV_NOTES_KEY = 'admin_dev_notes'
export const ADMIN_PROFILE_BUCKET = 'brand-assets'
export const ADMIN_AVATAR_PATH = 'admin-profile/avatar.jpg'
export const ADMIN_COVER_PATH = 'admin-profile/cover.jpg'
export const ADMIN_PROFILE_CACHE_KEY = 'byom.adminProfile'
export const ADMIN_DEV_NOTES_CACHE_KEY = 'byom.adminDevNotes'

export const DEV_NOTE_CATEGORIES = {
  fix: 'Fix',
  update: 'Update',
  note: 'Note',
}

const MAX_DEV_NOTES = 200
const MAX_NOTE_LENGTH = 200

// One record holds the admin identity and the public card fields.
export function createDefaultAdminProfile() {
  const card = createDefaultAdminCard()
  return {
    displayName: 'Admin',
    roleLabel: 'Platform Administrator',
    avatarUrl: '',
    coverUrl: '',
    username: card.slug,
    tagline: card.tagline,
    bio: card.bio,
    location: card.location,
    email: card.contactEmail,
    links: { ...card.links },
    verified: card.verified,
    cardVisible: card.cardVisible,
    sections: { ...card.sections },
  }
}

// Fills in defaults for missing or blank saved fields.
export function normalizeAdminProfile(saved) {
  const base = createDefaultAdminProfile()
  if (!saved || typeof saved !== 'object') return base
  const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '')
  const pickBool = (value, fallback) => (typeof value === 'boolean' ? value : fallback)
  const links = Object.fromEntries(
    Object.keys(base.links).map((key) => [
      key,
      typeof saved.links?.[key] === 'string' ? saved.links[key].trim().slice(0, 300) : base.links[key],
    ]),
  )
  const sections = Object.fromEntries(
    Object.keys(base.sections).map((key) => [key, pickBool(saved.sections?.[key], base.sections[key])]),
  )
  return {
    displayName: text(saved.displayName, 60) || base.displayName,
    roleLabel: text(saved.roleLabel, 60) || base.roleLabel,
    avatarUrl: typeof saved.avatarUrl === 'string' ? saved.avatarUrl : '',
    coverUrl: typeof saved.coverUrl === 'string' ? saved.coverUrl : '',
    username: normalizeAdminSlug(text(saved.username, 40)),
    tagline: text(saved.tagline, 140),
    bio: text(saved.bio, 280),
    location: text(saved.location, 80),
    email: text(saved.email, 120),
    links,
    verified: pickBool(saved.verified, base.verified),
    cardVisible: pickBool(saved.cardVisible, base.cardVisible),
    sections,
  }
}

function isValidNote(note) {
  return (
    note &&
    typeof note.id === 'string' &&
    typeof note.text === 'string' &&
    Object.hasOwn(DEV_NOTE_CATEGORIES, note.category)
  )
}

export function normalizeDevNotes(saved) {
  if (!Array.isArray(saved)) return []
  return saved
    .filter(isValidNote)
    .slice(0, MAX_DEV_NOTES)
    .map((note) => ({
      id: note.id,
      text: note.text.slice(0, MAX_NOTE_LENGTH),
      category: note.category,
      done: Boolean(note.done),
      createdAt: typeof note.createdAt === 'string' ? note.createdAt : new Date(0).toISOString(),
    }))
}

export function cleanNoteText(value) {
  return typeof value === 'string' ? value.trim().slice(0, MAX_NOTE_LENGTH) : ''
}
