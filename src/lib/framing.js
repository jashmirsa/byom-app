// Framing presets for the My Card image crop modal.
// avatar: square frame shown as a circle, exported at 512 x 512.
// cover: 16:5 banner (same ratio as the Live Preview header and Card Media thumbnail), exported 1400 px wide.
export const FRAME_PRESETS = {
  avatar: { shape: 'circle', aspect: 1, outputWidth: 512, outputType: 'image/jpeg', quality: 0.9 },
  cover: { shape: 'banner', aspect: 16 / 5, outputWidth: 1400, outputType: 'image/jpeg', quality: 0.85 },
}

export const MIN_ZOOM = 1
export const MAX_ZOOM = 3

const FILL_COLOR = '#09090B'

export function clampValue(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

// Display size of the frame in CSS pixels, fitted to the viewport.
export function frameSize(preset, viewportWidth) {
  const maxWidth = preset.shape === 'circle' ? 320 : 520
  const width = Math.max(160, Math.min(maxWidth, viewportWidth - 96))
  return { w: width, h: width / preset.aspect }
}

// Image size at a given zoom. The image always covers the frame (cover fit), so no empty gaps can appear.
export function scaledSize(natural, frame, zoom) {
  const base = Math.max(frame.w / natural.w, frame.h / natural.h)
  return { w: natural.w * base * zoom, h: natural.h * base * zoom }
}

// Pan is limited to the overflow of the scaled image past the frame.
export function clampOffset(offset, scaled, frame) {
  const maxX = Math.max(0, (scaled.w - frame.w) / 2)
  const maxY = Math.max(0, (scaled.h - frame.h) / 2)
  return { x: clampValue(offset.x, -maxX, maxX), y: clampValue(offset.y, -maxY, maxY) }
}

// Draws the framed region onto an off-screen canvas at the output size and returns a data URL.
// Throws if the canvas is tainted (remote image without CORS headers).
export function renderFramedImage(image, { frame, zoom, offset, outputWidth, outputType, quality }) {
  const natural = { w: image.naturalWidth, h: image.naturalHeight }
  const scaled = scaledSize(natural, frame, zoom)
  const pos = clampOffset(offset, scaled, frame)
  const k = outputWidth / frame.w
  const canvas = document.createElement('canvas')
  canvas.width = outputWidth
  canvas.height = Math.round(frame.h * k)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas unavailable')
  context.fillStyle = FILL_COLOR
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(
    image,
    (frame.w / 2 + pos.x - scaled.w / 2) * k,
    (frame.h / 2 + pos.y - scaled.h / 2) * k,
    scaled.w * k,
    scaled.h * k,
  )
  return canvas.toDataURL(outputType, quality)
}
