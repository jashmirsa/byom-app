import { cardStats, profile } from '../data/mockData'
import { DEFAULT_LINKS, SOCIAL_LINK_FIELDS } from './brandKit'

export const PHOTO_CATEGORIES = ['Press Shot', 'Live', 'Portrait', 'Brand']
export const PHOTO_FILTERS = ['All', ...PHOTO_CATEGORIES]
export const PHOTO_ACCEPT_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const PHOTO_MAX_BYTES = 15 * 1024 * 1024

// Stored copies are downscaled so the localStorage cache stays within quota.
const PHOTO_MAX_EDGE = 1600
const PHOTO_JPEG_QUALITY = 0.86

export const PRESS_THEMES = [
  { value: 'dark', label: 'Dark Minimal' },
  { value: 'light', label: 'Clean Light' },
]

export const KIT_LINK_FIELDS = SOCIAL_LINK_FIELDS

// Photo layout rule shared by the live preview and PDF: one photo or the lead of a 3-photo
// feature layout spans the full width; everything else sits in a two-column grid.
export function isHeroPhoto(index, count) {
  return count === 1 || (count === 3 && index === 0)
}

export function createId(prefix) {
  const random = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
  return `${prefix}-${random}`
}

// Tags and highlights differ by account type, so both are stored per role.
export function createDefaultPressKit() {
  return {
    displayName: profile.name,
    tagline: profile.tagline.dj,
    location: profile.location,
    shortBio: '',
    fullBio: profile.bio,
    tags: {
      dj: ['Afro-house', 'Deep house'],
      influencer: ['Lifestyle', 'Music'],
    },
    highlights: {
      dj: cardStats.dj.map((stat) => ({ id: createId('hl'), label: stat.label, value: stat.value })),
      influencer: cardStats.influencer.map((stat) => ({ id: createId('hl'), label: stat.label, value: stat.value })),
    },
    links: { ...DEFAULT_LINKS },
    bookingEmail: profile.email,
    selectedImageIds: [],
    showFeaturedMixes: true,
    theme: 'dark',
  }
}

export function splitList(text) {
  return text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

// Adds https:// to bare domains so saved links open correctly.
export function toHref(value = '') {
  const trimmed = value.trim()
  if (!trimmed) return ''
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
}

const YOUTUBE_ID_PATTERN = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|live\/|embed\/|shorts\/))([A-Za-z0-9_-]{11})/

export function extractYouTubeId(url = '') {
  return url.trim().match(YOUTUBE_ID_PATTERN)?.[1] ?? null
}

export function youtubeThumbnail(id) {
  return `https://img.youtube.com/vi/${id}/hqdefault.jpg`
}

export function youtubeWatchUrl(id) {
  return `https://www.youtube.com/watch?v=${id}`
}

export function youtubeEmbedUrl(id) {
  return `https://www.youtube.com/embed/${id}?autoplay=1`
}

// Downscales an image to a JPEG data URL; returns its final pixel size for layout.
export async function readPressPhoto(file) {
  const bitmap = await createImageBitmap(file)
  try {
    const scale = Math.min(1, PHOTO_MAX_EDGE / Math.max(bitmap.width, bitmap.height))
    const width = Math.round(bitmap.width * scale)
    const height = Math.round(bitmap.height * scale)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, width, height)
    context.drawImage(bitmap, 0, 0, width, height)
    return { dataUrl: canvas.toDataURL('image/jpeg', PHOTO_JPEG_QUALITY), width, height }
  } finally {
    bitmap.close()
  }
}
