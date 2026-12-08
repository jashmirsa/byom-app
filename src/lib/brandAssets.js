export const SVG_MAX_BYTES = 300 * 1024
export const UPLOAD_MAX_BYTES = 8 * 1024 * 1024

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

// Downscales to fit maxDimension so the data URL stays small enough for localStorage.
function downscale(src, { maxDimension, outputType, quality }) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      const scale = Math.min(1, maxDimension / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      const context = canvas.getContext('2d')
      if (!context) {
        reject(new Error('Canvas unavailable'))
        return
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL(outputType, quality))
    }
    image.onerror = () => reject(new Error('Image could not be decoded'))
    image.src = src
  })
}

// Keeps a single media value small enough for localStorage quota (about 0.7 MB of characters).
export const MAX_MEDIA_CHARS = 700_000

// Card media presets: profile picture 400 px square, cover 1400 px wide (16:5 crop in CSS).
export const PROFILE_OPTIONS = { maxDimension: 400, outputType: 'image/jpeg', quality: 0.85 }
export const COVER_OPTIONS = { maxDimension: 1400, outputType: 'image/jpeg', quality: 0.82 }

// SVGs are kept as-is (vector, small); raster images are downscaled and re-encoded.
// JPEG output is stepped down in quality until it fits the storage budget.
export async function readImageFile(file, { maxDimension = 512, outputType = 'image/jpeg', quality = 0.85 } = {}) {
  if (file.type === 'image/svg+xml') {
    if (file.size > SVG_MAX_BYTES) throw new Error('SVG is larger than 300 KB')
    return readAsDataUrl(file)
  }
  // Transparent sources stay PNG; JPEG would fill transparent pixels with black.
  const format = ['image/png', 'image/webp'].includes(file.type) ? 'image/png' : outputType
  const src = await readAsDataUrl(file)
  let result = await downscale(src, { maxDimension, outputType: format, quality })
  if (format !== 'image/jpeg') return result
  let currentQuality = quality
  while (result.length > MAX_MEDIA_CHARS && currentQuality > 0.4) {
    currentQuality = Math.round((currentQuality - 0.1) * 10) / 10
    result = await downscale(src, { maxDimension, outputType: format, quality: currentQuality })
  }
  return result
}
