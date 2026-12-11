import { SUPABASE_ANON_KEY, SUPABASE_URL, supabase } from './supabase'
import { uploadRawFile } from './storage'

export const HOMEPAGE_TABLE = 'homepage_settings'
export const HOMEPAGE_ROW_ID = 1
export const HOMEPAGE_MEDIA_BUCKET = 'homepage-media'
export const HOMEPAGE_VIDEO_MAX_BYTES = 50 * 1024 * 1024
export const HOMEPAGE_LOGO_MAX_BYTES = 1024 * 1024
export const HOMEPAGE_LOGO_TYPES = { 'image/png': 'png', 'image/svg+xml': 'svg', 'image/webp': 'webp' }
export const HOMEPAGE_PREVIEW_MAX_BYTES = 3 * 1024 * 1024
export const HOMEPAGE_PREVIEW_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }
export const HEADER_LOGO_HEIGHT_MIN = 28
export const HEADER_LOGO_HEIGHT_MAX = 56

const HEX_PATTERN = /^#[0-9a-f]{6}$/i
const MAX_TEXT_LENGTH = 300

export const GRADIENT_ANGLES = [
  { value: '180deg', label: 'Top to bottom' },
  { value: 'radial', label: 'Radial vignette' },
  { value: '135deg', label: 'Diagonal' },
]

const LINK = (label, href) => ({ label, href })
const STEP = (label, title) => ({ label, title, text: '' })
const CARD = (title, text, eyebrow = '', linkText = '', linkHref = '') => ({ eyebrow, title, text, linkText, linkHref, previewImageUrl: '' })

export const DEFAULT_HEADER_CONFIG = {
  navLinks: [LINK('Features', '#features'), LINK('Talent Card', '#talent-card'), LINK('How It Works', '#how-it-works'), LINK('Plugins', '/plugins')],
  ctaButtons: [
    { label: 'Get the App', href: '/download', style: 'outline' },
    { label: 'Sign In', href: 'auth:signin', style: 'text' },
    { label: 'Create Account', href: 'auth:signup', style: 'solid' },
  ],
}

export const DEFAULT_FEATURES_SECTION = {
  eyebrow: 'One connected workspace',
  title: 'Everything you need to move forward.',
  subtitle: 'Less admin between you and the next opportunity. Keep your work organized and your profile ready to send.',
  cards: [
    CARD('Live Talent Card', 'A shareable profile with your bio, links, press media and a direct route for people to discover BYOM.'),
    CARD('Booking Planner', 'Keep confirmed gigs, venues, dates and schedules together, ready to check at a glance.'),
    CARD('Invoices & Revenue', 'Track paid, pending and expected income in ZAR and USD, with invoices that look professional.'),
    CARD('Media Kit & Press', 'Give promoters quick access to high-resolution photos, your press kit and artist information.'),
    CARD('Networking & Social Pool', 'Find venues, brands and people across the music and creator community.'),
    CARD('Your Talent Card, live.', 'One polished link for your bio, socials, press photos and booking enquiries, with the official BYOM card close by.', 'Your public presence', 'See the BYOM card', '/card/byom'),
  ],
}

export const DEFAULT_SETUP_SECTION = {
  eyebrow: 'How it works',
  title: 'Set up once. Share everywhere.',
  text: 'Create your account, build your Talent Card and keep the practical side of your creative work in sync. When someone needs your details, send one link.',
  ctaText: 'Create your free account',
  ctaLink: 'auth:signup',
  steps: [STEP('01', 'Create your profile'), STEP('02', 'Organize your work'), STEP('03', 'Share your card')],
}

export const DEFAULT_FOOTER_CONFIG = {
  tagline: 'Be Your Own Manager',
  description: '',
  copyright: '© 2026 B.Y.O.M. Powered by Pianoland.',
  navLinks: [LINK('Official BYOM Card', '/card/byom'), LINK('Get the App', '/download'), LINK('Features', '#features'), LINK('Sign In', 'auth:signin'), LINK('Support', 'mailto:support@pianoland.co.za')],
  legalLinks: [LINK('Privacy', '/privacy'), LINK('Terms', '/terms')],
  socialLinks: ['Instagram', 'TikTok', 'YouTube', 'X', 'Spotify'].map((label) => LINK(label, '')),
}

export const DEFAULT_BOTTOM_CTA_SECTION = {
  eyebrow: 'Your next step',
  title: 'Bring your creative work together.',
  text: 'Create your profile and share a Talent Card built for your next opportunity.',
  primaryText: 'Create Account',
  primaryLink: 'auth:signup',
  secondaryText: 'Sign In',
  secondaryLink: 'auth:signin',
}

// Shown until the first save, so the public page matches the original hero copy.
export const DEFAULT_HOMEPAGE = {
  heroTitle: 'Be Your Own\nManager.',
  heroSubtitle: 'One home for artists, DJs and creators to manage gigs, invoices, revenue, media kits and a live Talent Card that’s ready to share.',
  heroCtaText: 'Get Started Free',
  heroCtaLink: '',
  heroSecondaryCtaText: 'Explore Official BYOM Card',
  heroSecondaryCtaLink: '/card/byom',
  heroVideoUrl: '',
  heroVideoOpacity: 60,
  gradientStartColor: '#09090b',
  gradientEndColor: '#09090b',
  gradientAngle: '180deg',
  gradientOpacity: 0,
  promoBannerEnabled: false,
  promoBadge: 'NEW',
  promoText: '',
  promoCtaText: 'Learn more',
  promoCtaUrl: '',
  promoAccentColor: '#ffffff',
  showcaseGigTitle: 'Saturday Night Live',
  showcaseGigSubtitle: 'Cape Town · 14 Nov',
  showcaseGigStatus: 'CONFIRMED',
  showcaseRevenue: 'R 24,800',
  showcaseTalentTitle: 'Your work, ready to share',
  bgMediaType: 'upload',
  youtubeUrl: '',
  primaryTextColor: '#ffffff',
  secondaryTextColor: '#a1a1aa',
  accentColor: '#ffffff',
  cardSurfaceColor: '#141417',
  cardBorderOpacity: 8,
  headerConfig: DEFAULT_HEADER_CONFIG,
  featuresSection: DEFAULT_FEATURES_SECTION,
  setupSection: DEFAULT_SETUP_SECTION,
  footerConfig: DEFAULT_FOOTER_CONFIG,
  homepageLogoUrl: '',
  headerLogoHeight: 36,
  showHeaderWordmark: false,
  footerCenterLogo: false,
  bottomCtaSection: DEFAULT_BOTTOM_CTA_SECTION,
}

const COLUMN_BY_FIELD = {
  heroTitle: 'hero_title',
  heroSubtitle: 'hero_subtitle',
  heroCtaText: 'hero_cta_text',
  heroCtaLink: 'hero_cta_link',
  heroSecondaryCtaText: 'secondary_cta_text',
  heroSecondaryCtaLink: 'secondary_cta_link',
  heroVideoUrl: 'hero_video_url',
  heroVideoOpacity: 'hero_video_opacity',
  gradientStartColor: 'gradient_start_color',
  gradientEndColor: 'gradient_end_color',
  gradientAngle: 'gradient_angle',
  gradientOpacity: 'gradient_opacity',
  promoBannerEnabled: 'promo_banner_enabled',
  promoBadge: 'promo_badge',
  promoText: 'promo_text',
  promoCtaText: 'promo_cta_text',
  promoCtaUrl: 'promo_cta_url',
  promoAccentColor: 'promo_accent_color',
  showcaseGigTitle: 'showcase_gig_title',
  showcaseGigSubtitle: 'showcase_gig_subtitle',
  showcaseGigStatus: 'showcase_gig_status',
  showcaseRevenue: 'showcase_revenue',
  showcaseTalentTitle: 'showcase_talent_title',
  bgMediaType: 'bg_media_type',
  youtubeUrl: 'youtube_url',
  primaryTextColor: 'primary_text_color',
  secondaryTextColor: 'secondary_text_color',
  accentColor: 'accent_color',
  cardSurfaceColor: 'card_surface_color',
  cardBorderOpacity: 'card_border_opacity',
  headerConfig: 'header_config',
  featuresSection: 'features_section',
  setupSection: 'setup_section',
  footerConfig: 'footer_config',
  homepageLogoUrl: 'homepage_logo_url',
  headerLogoHeight: 'header_logo_height',
  showHeaderWordmark: 'show_header_wordmark',
  footerCenterLogo: 'footer_center_logo',
  bottomCtaSection: 'bottom_cta_section',
}

const percent = (value, fallback) => {
  const number = Number(value)
  return Number.isFinite(number) ? Math.min(100, Math.max(0, Math.round(number))) : fallback
}
const hexColor = (value, fallback) => (typeof value === 'string' && HEX_PATTERN.test(value) ? value.toLowerCase() : fallback)
const integerInRange = (min, max) => (value, fallback) => {
  if (value === null || value === undefined || value === '') return fallback
  const number = Math.round(Number(value))
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback
}

const MAX_LIST_LENGTH = 12

// Keeps the shape of the fallback. Lists take their item shape from the fallback, so saved items always have the same keys.
function mergeValue(input, fallback) {
  if (Array.isArray(fallback)) {
    if (!Array.isArray(input)) return fallback
    return input.slice(0, MAX_LIST_LENGTH).map((item, index) => mergeValue(item, fallback[index] ?? fallback[0]))
  }
  if (fallback && typeof fallback === 'object') {
    const source = input && typeof input === 'object' ? input : {}
    return Object.fromEntries(Object.keys(fallback).map((key) => [key, mergeValue(source[key], fallback[key])]))
  }
  return typeof input === 'string' ? input.slice(0, MAX_TEXT_LENGTH) : fallback
}

const SANITIZERS = {
  heroVideoOpacity: percent,
  gradientOpacity: percent,
  cardBorderOpacity: percent,
  gradientStartColor: hexColor,
  gradientEndColor: hexColor,
  promoAccentColor: hexColor,
  primaryTextColor: hexColor,
  secondaryTextColor: hexColor,
  accentColor: hexColor,
  cardSurfaceColor: hexColor,
  gradientAngle: (value, fallback) => (GRADIENT_ANGLES.some((angle) => angle.value === value) ? value : fallback),
  bgMediaType: (value, fallback) => (value === 'upload' || value === 'youtube' ? value : fallback),
  promoBannerEnabled: (value, fallback) => (typeof value === 'boolean' ? value : fallback),
  headerLogoHeight: integerInRange(HEADER_LOGO_HEIGHT_MIN, HEADER_LOGO_HEIGHT_MAX),
  showHeaderWordmark: (value, fallback) => (typeof value === 'boolean' ? value : fallback),
  footerCenterLogo: (value, fallback) => (typeof value === 'boolean' ? value : fallback),
}

// Accepts camelCase settings with any shape and returns a complete, safe object.
export function normalizeHomepage(input) {
  const source = input ?? {}
  return Object.fromEntries(
    Object.entries(DEFAULT_HOMEPAGE).map(([field, fallback]) => {
      const sanitize = SANITIZERS[field] ?? mergeValue
      return [field, sanitize(source[field], fallback)]
    }),
  )
}

const YOUTUBE_ID_PATTERN = /^[\w-]{11}$/

// Accepts watch, youtu.be, embed, shorts and live URLs. Returns the 11-character video id, or null.
export function parseYouTubeId(input) {
  const value = (input ?? '').trim()
  if (!value) return null
  let url
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`)
  } catch {
    return null
  }
  const host = url.hostname.replace(/^www\./, '')
  let id = null
  if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0]
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v')
    else id = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/?#]+)/)?.[1] ?? null
  }
  return id && YOUTUBE_ID_PATTERN.test(id) ? id : null
}

function contrastText(hex) {
  const [red, green, blue] = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16))
  return (red * 299 + green * 587 + blue * 114) / 1000 > 150 ? '#09090b' : '#ffffff'
}

// CSS variables read by the public homepage and the Studio preview, so colour changes apply without re-rendering each class.
export function homepageThemeStyle(settings) {
  const theme = normalizeHomepage(settings)
  return {
    '--hp-text': theme.primaryTextColor,
    '--hp-muted': theme.secondaryTextColor,
    '--hp-accent': theme.accentColor,
    '--hp-accent-text': contrastText(theme.accentColor),
    '--hp-card': theme.cardSurfaceColor,
    '--hp-border': `rgb(255 255 255 / ${theme.cardBorderOpacity / 100})`,
  }
}

export function homepageFromRow(row) {
  return normalizeHomepage(Object.fromEntries(Object.entries(COLUMN_BY_FIELD).map(([field, column]) => [field, row?.[column]])))
}

function rowFromHomepage(settings) {
  const normalized = normalizeHomepage(settings)
  return Object.fromEntries(Object.entries(COLUMN_BY_FIELD).map(([field, column]) => [column, normalized[field]]))
}

function withAlpha(hex, opacity) {
  const red = parseInt(hex.slice(1, 3), 16)
  const green = parseInt(hex.slice(3, 5), 16)
  const blue = parseInt(hex.slice(5, 7), 16)
  return `rgb(${red} ${green} ${blue} / ${opacity / 100})`
}

export function gradientBackground(settings) {
  const { gradientStartColor, gradientEndColor, gradientAngle, gradientOpacity } = normalizeHomepage(settings)
  const start = withAlpha(gradientStartColor, gradientOpacity)
  const end = withAlpha(gradientEndColor, gradientOpacity)
  if (gradientAngle === 'radial') return `radial-gradient(ellipse at center, ${start} 0%, ${end} 100%)`
  return `linear-gradient(${gradientAngle}, ${start}, ${end})`
}

const VIDEO_EXTENSIONS = { 'video/mp4': 'mp4', 'video/webm': 'webm' }

// Returns 'mp4' or 'webm' for a supported file, otherwise null. Falls back to the file name when the browser omits the MIME type.
export function homepageVideoExtension(file) {
  if (VIDEO_EXTENSIONS[file.type]) return VIDEO_EXTENSIONS[file.type]
  const extension = file.name.split('.').pop().toLowerCase()
  return Object.values(VIDEO_EXTENSIONS).includes(extension) ? extension : null
}

export async function fetchHomepageSettings() {
  const { data, error } = await supabase.from(HOMEPAGE_TABLE).select('*').eq('id', HOMEPAGE_ROW_ID).maybeSingle()
  if (error) throw error
  return homepageFromRow(data)
}

export async function saveHomepageSettings(settings) {
  const { error } = await supabase
    .from(HOMEPAGE_TABLE)
    .upsert({ id: HOMEPAGE_ROW_ID, ...rowFromHomepage(settings), updated_at: new Date().toISOString() })
  if (error) throw error
}

// XHR gives upload progress, which supabase-js does not expose. Returns the public URL.
export async function uploadHomepageVideo(file, extension, onProgress) {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token ?? SUPABASE_ANON_KEY
  const path = `hero/${Date.now()}.${extension}`

  await new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', `${SUPABASE_URL}/storage/v1/object/${HOMEPAGE_MEDIA_BUCKET}/${path}`)
    request.setRequestHeader('Authorization', `Bearer ${token}`)
    request.setRequestHeader('apikey', SUPABASE_ANON_KEY)
    request.setRequestHeader('x-upsert', 'true')
    request.setRequestHeader('Content-Type', `video/${extension}`)
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    request.onload = () => (request.status >= 200 && request.status < 300 ? resolve() : reject(new Error('The video could not be uploaded.')))
    request.onerror = () => reject(new Error('The video could not be uploaded. Check your connection and try again.'))
    request.send(file)
  })

  return supabase.storage.from(HOMEPAGE_MEDIA_BUCKET).getPublicUrl(path).data.publicUrl
}

// Uploads the header logo to homepage-media. Returns the public URL with a cache-busting query.
export function uploadHomepageLogo(file, extension) {
  return uploadRawFile(file, `logo/${Date.now()}.${extension}`, { bucket: HOMEPAGE_MEDIA_BUCKET, contentType: file.type })
}

// Uploads a bento card screenshot to homepage-media. Returns the public URL with a cache-busting query.
export function uploadFeaturePreview(file, extension) {
  return uploadRawFile(file, `features/${Date.now()}.${extension}`, { bucket: HOMEPAGE_MEDIA_BUCKET, contentType: file.type })
}

export async function removeHomepageMedia(url) {
  const marker = `/object/public/${HOMEPAGE_MEDIA_BUCKET}/`
  const index = url.indexOf(marker)
  if (index === -1) return
  const path = decodeURIComponent(url.slice(index + marker.length).split('?')[0])
  await supabase.storage.from(HOMEPAGE_MEDIA_BUCKET).remove([path])
}
