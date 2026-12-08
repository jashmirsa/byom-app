import { supabase } from './supabase'

const MEDIA_BUCKET = 'byom-media'

export function loadJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key)
    return raw === null ? fallback : JSON.parse(raw)
  } catch {
    return fallback
  }
}

export function saveJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage can be full or unavailable (private mode); the in-memory state still works.
  }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Image could not be decoded'))
    image.src = src
  })
}

// JPEG has no alpha channel, so transparent pixels would turn black. Only opaque images use it.
const ALPHA_MIME_TYPES = ['image/png', 'image/webp']

function needsAlpha(fileOrDataUrl, objectPath) {
  const type = typeof fileOrDataUrl === 'string' ? /^data:([^;,]+)/.exec(fileOrDataUrl)?.[1] : fileOrDataUrl.type
  return ALPHA_MIME_TYPES.includes(type) || /logo/i.test(objectPath)
}

// Downscales a raster image to maxDimension and encodes it as PNG (alpha kept) or JPEG.
async function compressImage(source, { maxDimension, quality, format }) {
  const image = await loadImage(source)
  const scale = Math.min(1, maxDimension / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas unavailable')
  if (format === 'image/png') context.clearRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Image could not be encoded'))),
      format,
      format === 'image/jpeg' ? quality : undefined,
    )
  })
}

// Uploads to the public byom-media bucket and returns the public URL. objectPath should be
// user-scoped, e.g. `${userId}/avatar.jpg`, so storage policies can restrict writes to the owner.
// Use maxDimension 400 for avatars and logos, 1400 for covers, press photos and Gig Guide photos.
export async function uploadMediaFile(fileOrDataUrl, objectPath, { maxDimension = 1400, quality = 0.85, bucket = MEDIA_BUCKET } = {}) {
  const isDataUrl = typeof fileOrDataUrl === 'string'
  const isSvg = !isDataUrl && fileOrDataUrl.type === 'image/svg+xml'
  const source = isDataUrl ? fileOrDataUrl : URL.createObjectURL(fileOrDataUrl)

  try {
    // SVGs are vector and small, so they are uploaded untouched.
    const format = !isSvg && needsAlpha(fileOrDataUrl, objectPath) ? 'image/png' : 'image/jpeg'
    const body = isSvg ? fileOrDataUrl : await compressImage(source, { maxDimension, quality, format })
    const contentType = isSvg ? 'image/svg+xml' : format
    const extension = isSvg ? 'svg' : format === 'image/png' ? 'png' : 'jpg'
    const path = objectPath.replace(/\.[a-z0-9]+$/i, `.${extension}`)

    const { error } = await supabase.storage
      .from(bucket)
      .upload(path, body, { upsert: true, contentType, cacheControl: '3600' })
    if (error) throw error

    // Cache-busting query refreshes replaced files at the same permanent path.
    const { data } = supabase.storage.from(bucket).getPublicUrl(path)
    return `${data.publicUrl}?t=${Date.now()}`
  } finally {
    if (!isDataUrl) URL.revokeObjectURL(source)
  }
}

// Uploads a file byte-for-byte (video, GIF, animated WebP). Returns the public URL with a cache-busting query.
export async function uploadRawFile(file, objectPath, { contentType, bucket }) {
  const { error } = await supabase.storage.from(bucket).upload(objectPath, file, { upsert: true, contentType, cacheControl: '3600' })
  if (error) throw error
  const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath)
  return `${data.publicUrl}?t=${Date.now()}`
}
