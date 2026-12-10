import { createBlankBrandKit, DEFAULT_CARD_VISIBILITY } from './brandKit'
import { DEFAULT_THEME_SETTINGS } from './themeSettings'

export const ROLES = { ADMIN: 'admin', USER: 'user' }
export const STATUSES = { PENDING: 'pending', APPROVED: 'approved', SUSPENDED: 'suspended' }
export const MIN_PASSWORD_LENGTH = 6

export const normalizeEmail = (value = '') => value.trim().toLowerCase()

export function isUsernameTaken(users, username, exceptId = null) {
  return users.some((user) => user.id !== exceptId && user.brandKit?.username === username)
}

export function isEmailTaken(users, email, exceptId = null) {
  const normalized = normalizeEmail(email)
  return users.some((user) => user.id !== exceptId && user.email === normalized)
}

// Audience values: 'all' | 'dj' | 'influencer' | 'verified' | 'user:<id>'.
// Items without an audience default to 'all'.
export function audienceMatches(user, audience = 'all') {
  if (!user) return false
  if (!audience || audience === 'all') return true
  if (audience === 'dj') return user.accountType === 'dj'
  if (audience === 'influencer') return user.accountType === 'influencer'
  if (audience === 'verified') return Boolean(user.isVerified)
  if (audience.startsWith('user:')) return user.id === audience.slice(5)
  return false
}

export function generateTempPassword(length = 10) {
  const alphabet = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint32Array(length)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (value) => alphabet[value % alphabet.length]).join('')
}

export function createUserRecord({
  id,
  email,
  password,
  role = ROLES.USER,
  status = STATUSES.APPROVED,
  isVerified = false,
  accountType = 'dj',
  brandKit,
  themeSettings,
  cardVisibility,
  createdAt = new Date().toISOString(),
}) {
  return {
    id,
    email: normalizeEmail(email),
    password,
    role,
    status,
    isVerified,
    accountType,
    brandKit: brandKit ?? createBlankBrandKit(),
    themeSettings: { ...DEFAULT_THEME_SETTINGS, ...themeSettings },
    cardVisibility: { ...DEFAULT_CARD_VISIBILITY, ...cardVisibility },
    createdAt,
  }
}
