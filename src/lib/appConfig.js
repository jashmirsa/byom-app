// Global app configuration shared by every user: branding, accent colour and module feature switches.
// Stored in public.app_settings (see supabase/migration_9_admin_studio_and_nav.sql).

export const DEFAULT_LOGO_SRC = '/assets/01_Insignia_White.png'
export const DEFAULT_ACCENT = '#67e8f9'
export const DEFAULT_SITE_NAME = 'B.Y.O.M'
export const DEFAULT_SITE_TAGLINE = 'Artist & Creator Hub'
export const DEFAULT_LOGO_SCALE = 100
export const LOGO_SCALE_MIN = 50
export const LOGO_SCALE_MAX = 150
export const BRANDING_KEY = 'app_branding'
export const FEATURES_KEY = 'app_features'
export const HERO_PROMO_KEY = 'hero_promo'
export const HERO_FLOATING_CARD_KEY = 'show_hero_floating_card'
export const HERO_PROMO_DISMISS_KEY = 'byom_hero_promo_dismissed'
export const GUESTLIST_PASS_KEY = 'guestlist_pass_defaults'
export const LAYOUT_KEY = 'sidebar_nav_order'

export const PASS_THEME_OPTIONS = [
  { id: 'gold', label: 'Gold' },
  { id: 'silver', label: 'Silver' },
  { id: 'holographic', label: 'Holographic' },
]
export const DEFAULT_PASS_THEME = 'gold'
export const DEFAULT_PASS_HEADER_LABEL = 'VIP ACCESS'
export const DEFAULT_PASS_FOOTER_NOTE = 'Present this pass at the door. Pass codes are single-entry.'
export const PASS_HEADER_LABEL_MAX = 24
export const PASS_FOOTER_NOTE_MAX = 120

export const SPLASH_BUCKET = 'splash-media'
export const SPLASH_MAX_BYTES = 25 * 1024 * 1024
export const SPLASH_MAX_DURATION_MIN = 1
export const SPLASH_MAX_DURATION_MAX = 60
export const DEFAULT_SPLASH_DURATION = 8
// Accepted intro uploads. The type decides how the player treats the file.
export const SPLASH_FILE_TYPES = {
  'video/mp4': { extension: 'mp4', mediaType: 'video' },
  'video/webm': { extension: 'webm', mediaType: 'video' },
  'image/gif': { extension: 'gif', mediaType: 'image' },
  'image/webp': { extension: 'webp', mediaType: 'image' },
}

export const ACCENT_PRESETS = [
  { label: 'Cyan', value: '#67e8f9' },
  { label: 'Violet', value: '#c4b5fd' },
  { label: 'Emerald', value: '#6ee7b7' },
  { label: 'Amber', value: '#fcd34d' },
  { label: 'Rose', value: '#fda4af' },
  { label: 'White', value: '#ffffff' },
  { label: 'Rose Gold (Influencer)', value: '#d9778d' },
  { label: 'Electric Violet (Influencer)', value: '#a78bfa' },
]

// Each toggle controls one or more page IDs from src/data/navigation.js.
// Pages not listed here are always enabled.
export const FEATURE_TOGGLES = [
  { key: 'home', label: 'Home dashboard', pageIds: ['home'] },
  { key: 'card-snapshot', label: 'My Card Snapshot', pageIds: ['card-snapshot'] },
  { key: 'quick-actions', label: 'Quick Actions & Alerts', pageIds: ['quick-actions'] },
  { key: 'important-links', label: 'Important Links', pageIds: ['important-links'] },
  { key: 'my-gigs', label: 'My Gigs', pageIds: ['my-gigs'] },
  { key: 'venues-db', label: 'Venue & Promoter Database', pageIds: ['venues-db'] },
  { key: 'gig-guide', label: 'Generate Gig Guide', pageIds: ['gig-guide'] },
  { key: 'dj-prep', label: 'BYOM DJ Prep', pageIds: ['dj-prep'] },
  { key: 'invoices', label: 'Invoices', pageIds: ['my-invoices', 'invoice-templates', 'invoice-details'] },
  { key: 'press-kit', label: 'Create Press Kit', pageIds: ['press-kit'] },
  { key: 'upload-press', label: 'Upload Press Media', pageIds: ['upload-press'] },
  { key: 'upload-mixes', label: 'Upload Mixes', pageIds: ['upload-mixes'] },
  { key: 'rate-card', label: 'Rate Card', pageIds: ['rate-card'] },
  { key: 'find-venues', label: 'Find Venues', pageIds: ['find-venues'] },
  { key: 'social-tools', label: 'Social Media Tools', pageIds: ['social-tools'] },
  { key: 'find-brands', label: 'Find Brands', pageIds: ['find-brands'] },
  { key: 'draft-pitch', label: 'Draft A Pitch', pageIds: ['draft-pitch'] },
  { key: 'my-card', label: 'My Card', pageIds: ['my-card'] },
  { key: 'brand-kit', label: 'Brand Kit Upload', pageIds: ['brand-kit'] },
  { key: 'notifications', label: 'Notifications', pageIds: ['bookings', 'system-updates'] },
  { key: 'help-guides', label: 'Help & Guides', pageIds: ['help-guides'] },
]

const featureByPageId = new Map(FEATURE_TOGGLES.flatMap((toggle) => toggle.pageIds.map((id) => [id, toggle.key])))

export function isHexColor(value) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
}

export function normalizeAccent(value) {
  return isHexColor(value) ? value.toLowerCase() : DEFAULT_ACCENT
}

export function normalizeLogoScale(value) {
  if (value === null || value === undefined || value === '') return DEFAULT_LOGO_SCALE
  const number = Math.round(Number(value))
  if (!Number.isFinite(number)) return DEFAULT_LOGO_SCALE
  return Math.min(LOGO_SCALE_MAX, Math.max(LOGO_SCALE_MIN, number))
}

export const SPLASH_CACHE_KEY = 'byom_cached_splash'

// Read synchronously at boot so the intro can start before Supabase responds.
export function readCachedSplash() {
  try {
    const cached = JSON.parse(window.localStorage.getItem(SPLASH_CACHE_KEY) ?? 'null')
    return cached?.splashEnabled && cached.splashMediaUrl ? cached : null
  } catch {
    return null
  }
}

export function writeCachedSplash(branding) {
  const cached = {
    splashMediaUrl: branding.splashMediaUrl,
    splashMediaType: branding.splashMediaType,
    splashFit: branding.splashFit,
    splashEnabled: branding.splashEnabled,
    splashMaxDurationSec: branding.splashMaxDurationSec,
    splashSkipEnabled: branding.splashSkipEnabled,
  }
  try {
    window.localStorage.setItem(SPLASH_CACHE_KEY, JSON.stringify(cached))
  } catch {
    // Storage full or blocked: the next visit simply waits for Supabase.
  }
}

export function normalizeSplashDuration(value) {
  const number = Math.round(Number(value))
  if (!Number.isFinite(number)) return DEFAULT_SPLASH_DURATION
  return Math.min(SPLASH_MAX_DURATION_MAX, Math.max(SPLASH_MAX_DURATION_MIN, number))
}

export function normalizeSplashMediaType(url, value) {
  if (!url) return 'default'
  return value === 'video' || value === 'image' ? value : 'image'
}

export function normalizeBranding(value) {
  const splashMediaUrl = typeof value?.splashMediaUrl === 'string' ? value.splashMediaUrl : ''
  return {
    logoUrl: typeof value?.logoUrl === 'string' ? value.logoUrl : '',
    faviconUrl: typeof value?.faviconUrl === 'string' ? value.faviconUrl : '',
    accentColor: normalizeAccent(value?.accentColor),
    logoScale: normalizeLogoScale(value?.logoScale),
    siteName: typeof value?.siteName === 'string' ? value.siteName.trim().slice(0, 40) || DEFAULT_SITE_NAME : DEFAULT_SITE_NAME,
    siteTagline: typeof value?.siteTagline === 'string' ? value.siteTagline.trim().slice(0, 60) : DEFAULT_SITE_TAGLINE,
    splashMediaUrl,
    splashMediaType: normalizeSplashMediaType(splashMediaUrl, value?.splashMediaType),
    splashEnabled: value?.splashEnabled !== false,
    splashFit: value?.splashFit === 'cover' ? 'cover' : 'contain',
    splashMaxDurationSec: normalizeSplashDuration(value?.splashMaxDurationSec),
    splashSkipEnabled: value?.splashSkipEnabled !== false,
    hideTopGlassBar: value?.hideTopGlassBar === true,
  }
}

export function formatDocumentTitle(siteName, siteTagline) {
  return siteTagline ? `${siteName} | ${siteTagline}` : siteName
}

export function normalizeFeatures(value) {
  const features = {}
  if (value && typeof value === 'object') {
    for (const toggle of FEATURE_TOGGLES) {
      if (typeof value[toggle.key] === 'boolean') features[toggle.key] = value[toggle.key]
    }
  }
  return features
}

// Admin-wide Guestlist pass defaults. A blank header label or footer note is kept as-is so it can hide the element.
export function normalizePassDefaults(value) {
  const theme = PASS_THEME_OPTIONS.some((option) => option.id === value?.theme) ? value.theme : DEFAULT_PASS_THEME
  return {
    theme,
    headerLabel: typeof value?.headerLabel === 'string'
      ? value.headerLabel.trim().slice(0, PASS_HEADER_LABEL_MAX)
      : DEFAULT_PASS_HEADER_LABEL,
    footerNote: typeof value?.footerNote === 'string'
      ? value.footerNote.trim().slice(0, PASS_FOOTER_NOTE_MAX)
      : DEFAULT_PASS_FOOTER_NOTE,
  }
}

// Defaults to shown: only an explicit false hides the landing hero's floating dashboard card.
export function normalizeHeroFloatingCard(value) {
  return value !== false
}

// Copy fields only; toggling enabled does not republish a dismissed spotlight.
export const HERO_PROMO_COPY_FIELDS = ['badgeText', 'title', 'description', 'ctaLabel', 'ctaRoute']

const promoText = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '')

export const HERO_PROMO_ICONS = ['verified', 'caution', 'sparkles', 'none']

export function normalizeHeroPromo(value) {
  const ctaRoute = promoText(value?.ctaRoute, 120)
  return {
    id: promoText(value?.id, 60),
    enabled: value?.enabled === true,
    icon: HERO_PROMO_ICONS.includes(value?.icon) ? value.icon : 'none',
    badgeText: promoText(value?.badgeText, 24) || 'NEW FEATURE',
    title: promoText(value?.title, 60),
    description: promoText(value?.description, 160),
    ctaLabel: promoText(value?.ctaLabel, 24) || 'Explore',
    ctaRoute: ctaRoute.startsWith('/') ? ctaRoute : '',
  }
}

// The spotlight renders only when enabled and titled. The button is optional.
export function isHeroPromoLive(promo) {
  return Boolean(promo?.enabled && promo.id && promo.title)
}

// Pages without a toggle are always enabled. A toggle is enabled unless explicitly switched off.
export function isPageEnabled(pageId, features) {
  const key = featureByPageId.get(pageId)
  if (!key) return true
  return features?.[key] !== false
}

export function isFeatureKeyEnabled(key, features) {
  return features?.[key] !== false
}

export function hexToRgbTriplet(hex) {
  const value = normalizeAccent(hex).slice(1)
  const r = parseInt(value.slice(0, 2), 16)
  const g = parseInt(value.slice(2, 4), 16)
  const b = parseInt(value.slice(4, 6), 16)
  return `${r} ${g} ${b}`
}
