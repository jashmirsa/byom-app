// Shared preparation for DOM-to-image exports. Mobile browsers drop cross-origin and CSS background layers,
// so every image is inlined as a data: URL and decoded before the capture runs.

// iOS Safari limits canvas memory to roughly 16.7M pixels; stay under that so the export never blanks.
const MAX_CANVAS_AREA = 16_000_000

const CSS_URL_PATTERN = /url\((['"]?)(.*?)\1\)/g

// Reads an image through an <img crossOrigin="anonymous"> element and re-encodes it as a data URL.
// Works where fetch() is blocked by missing CORS headers on the fetch path but the image itself can still load.
async function imageToDataUrl(src) {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = src
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  canvas.getContext('2d').drawImage(img, 0, 0)
  return canvas.toDataURL('image/png')
}

// Appends a timestamp to remote URLs so the browser never reuses a cached non-CORS response.
export function cacheBustedUrl(src) {
  if (!/^https?:/i.test(src)) return src
  return `${src}${src.includes('?') ? '&' : '?'}t=${Date.now()}`
}

export async function toDataUrl(src, { cacheBust = false } = {}) {
  if (src.startsWith('data:')) return src
  const url = cacheBust ? cacheBustedUrl(src) : src
  try {
    const response = await fetch(url, { mode: 'cors', credentials: 'omit', cache: cacheBust ? 'no-store' : 'default' })
    if (!response.ok) throw new Error(`Failed to fetch: ${response.status}`)
    const blob = await response.blob()
    return await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
  } catch (fetchError) {
    try {
      return await imageToDataUrl(url)
    } catch {
      // Keep the original URL so the export still renders when the asset can't be read at all.
      console.warn(`Could not inline image ${src}:`, fetchError.message)
      return url
    }
  }
}

// Decoded image ready for ctx.drawImage. Rejects when the photo cannot be read, so callers never draw a blank layer.
export async function loadExportImage(src) {
  const url = await toDataUrl(src, { cacheBust: true })
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = url
  await img.decode()
  return img
}

// Inlines <img> sources and CSS background-image URLs under root. Returns a function that restores the originals.
export async function inlineExportAssets(root) {
  const restores = []

  for (const img of root.querySelectorAll('img')) {
    const original = img.getAttribute('src')
    if (!original) continue
    const dataUrl = await toDataUrl(original)
    img.src = dataUrl
    restores.push(() => img.setAttribute('src', original))
  }

  for (const el of root.querySelectorAll('*')) {
    const computed = window.getComputedStyle(el).backgroundImage
    if (!computed || computed === 'none') continue
    const urls = [...computed.matchAll(CSS_URL_PATTERN)].map((match) => match[2])
    if (urls.length === 0) continue
    const originalInline = el.style.backgroundImage
    const inlined = []
    for (const url of urls) inlined.push(await toDataUrl(url))
    el.style.backgroundImage = inlined.map((url) => `url("${url}")`).join(', ')
    restores.push(() => {
      el.style.backgroundImage = originalInline
    })
  }

  return () => restores.forEach((restore) => restore())
}

// Waits for web fonts and every <img> to decode, so the capture never catches a half-loaded layer.
export async function waitForExportAssets(root) {
  if (document.fonts?.ready) await document.fonts.ready
  await Promise.all(
    [...root.querySelectorAll('img')].map((img) => img.decode().catch(() => undefined)),
  )
}

// Keeps the requested pixel ratio unless the output would exceed the mobile canvas limit.
export function exportPixelRatio(width, height, desired = 3) {
  const area = width * height
  if (!area) return desired
  return Math.min(desired, Math.sqrt(MAX_CANVAS_AREA / area))
}
