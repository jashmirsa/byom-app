import { SUPABASE_ANON_KEY, SUPABASE_URL, supabase } from './supabase'

export const HOMEPAGE_TABLE = 'homepage_settings'
export const HOMEPAGE_ROW_ID = 1
export const HOMEPAGE_MEDIA_BUCKET = 'homepage-media'
export const HOMEPAGE_VIDEO_MAX_BYTES = 50 * 1024 * 1024

const HEX_PATTERN = /^#[0-9a-f]{6}$/i
const MAX_TEXT_LENGTH = 300

export const GRADIENT_ANGLES = [
  { value: '180deg', label: 'Top to bottom' },
  { value: 'radial', label: 'Radial vignette' },
  { value: '135deg', label: 'Diagonal' },
]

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
}

const percent = (value, fallback) => {
  const number = Number(value)
  return Number.isFinite(number) ? Math.min(100, Math.max(0, Math.round(number))) : fallback
}
const hexColor = (value, fallback) => (typeof value === 'string' && HEX_PATTERN.test(value) ? value.toLowerCase() : fallback)
const text = (value, fallback) => (typeof value === 'string' ? value.slice(0, MAX_TEXT_LENGTH) : fallback)

const SANITIZERS = {
  heroVideoOpacity: percent,
  gradientOpacity: percent,
  gradientStartColor: hexColor,
  gradientEndColor: hexColor,
  promoAccentColor: hexColor,
  gradientAngle: (value, fallback) => (GRADIENT_ANGLES.some((angle) => angle.value === value) ? value : fallback),
  promoBannerEnabled: (value, fallback) => (typeof value === 'boolean' ? value : fallback),
}

// Accepts camelCase settings with any shape and returns a complete, safe object.
export function normalizeHomepage(input) {
  const source = input ?? {}
  return Object.fromEntries(
    Object.entries(DEFAULT_HOMEPAGE).map(([field, fallback]) => {
      const sanitize = SANITIZERS[field] ?? text
      return [field, sanitize(source[field], fallback)]
    }),
  )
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

export async function removeHomepageVideo(url) {
  const marker = `/object/public/${HOMEPAGE_MEDIA_BUCKET}/`
  const index = url.indexOf(marker)
  if (index === -1) return
  const path = decodeURIComponent(url.slice(index + marker.length).split('?')[0])
  await supabase.storage.from(HOMEPAGE_MEDIA_BUCKET).remove([path])
}
