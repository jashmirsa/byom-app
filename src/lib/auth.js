import { createBlankBrandKit, createDefaultBrandKit, DEFAULT_CARD_VISIBILITY } from './brandKit'
import { DEFAULT_THEME_SETTINGS } from './themeSettings'

export const ROLES = { ADMIN: 'admin', USER: 'user' }
export const STATUSES = { PENDING: 'pending', APPROVED: 'approved', SUSPENDED: 'suspended' }
export const MIN_PASSWORD_LENGTH = 6

// Jashmir is the single admin account. The retired admin@pianoland.co.za record is folded into it.
export const UNIFIED_ADMIN_ID = 'user-jashmir'
export const UNIFIED_ADMIN_EMAIL = 'jashmir@pianoland.co.za'
export const DEMO_ADMIN_PASSWORD = 'byom123'
export const LEGACY_ADMIN_ID = 'user-admin'
export const LEGACY_ADMIN_EMAIL = 'admin@pianoland.co.za'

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

// Seed accounts for the demo. The legacy single-user account (byom.account.v1) migrates into Jashmir.
export function createSeedUsers(legacyAccount = null) {
  const createdAt = '2026-01-01T00:00:00.000Z'
  const jashmirKit = { ...createDefaultBrandKit(), ...legacyAccount?.brandKit }
  return [
    createUserRecord({
      id: UNIFIED_ADMIN_ID,
      email: UNIFIED_ADMIN_EMAIL,
      password: DEMO_ADMIN_PASSWORD,
      role: ROLES.ADMIN,
      status: STATUSES.APPROVED,
      isVerified: true,
      accountType: legacyAccount?.accountType ?? 'dj',
      brandKit: jashmirKit,
      themeSettings: legacyAccount?.themeSettings,
      cardVisibility: legacyAccount?.cardVisibility,
      createdAt,
    }),
    createUserRecord({
      id: 'user-maya',
      email: 'maya@creator.co.za',
      password: 'byom123',
      role: ROLES.USER,
      status: STATUSES.PENDING,
      isVerified: false,
      accountType: 'influencer',
      brandKit: createBlankBrandKit({
        displayName: 'Maya Creates',
        username: 'maya-creates',
        tagline: 'Lifestyle and music creator',
        location: 'Cape Town, South Africa',
        bookingEmail: 'maya@creator.co.za',
      }),
      createdAt,
    }),
  ]
}

// Idempotent: safe to run on every load until no legacy admin record remains.
export function unifyAdminAccount(users) {
  return users
    .filter((user) => user.id !== LEGACY_ADMIN_ID && user.email !== LEGACY_ADMIN_EMAIL)
    .map((user) =>
      user.email === UNIFIED_ADMIN_EMAIL
        ? { ...user, role: ROLES.ADMIN, status: STATUSES.APPROVED, isVerified: true, accountType: 'dj' }
        : user,
    )
}
