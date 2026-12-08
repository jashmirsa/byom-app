// Monochrome 24x24 platform glyphs. Markup uses currentColor so one definition serves
// the React component (inherits text colour) and the PDF rasteriser (forced to white).
export const SOCIAL_ICON_MARKUP = {
  instagram:
    '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none"/>',
  tiktok:
    '<path fill="currentColor" stroke="none" d="M16.5 3h-3.1v12.6a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.5a5.7 5.7 0 1 0 4.9 5.6V9.2a7 7 0 0 0 4 1.3V7.4a4 4 0 0 1-4-4.4z"/>',
  youtube:
    '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path fill="currentColor" stroke="none" d="M10 9.5v5l4.5-2.5z"/>',
  spotify:
    '<circle cx="12" cy="12" r="9.5"/><path d="M7 9.5c3.3-1 7-.7 10 1M7.5 12.8c2.8-.8 5.8-.5 8.2.9M8 15.8c2.2-.6 4.5-.4 6.4.7"/>',
  soundcloud:
    '<path fill="currentColor" stroke="none" d="M2.5 14.5h.6v2.5h-.6zM4.6 13.5h.6v3.5h-.6zM6.7 12.2h.6v4.8h-.6zM8.8 11h.6v6h-.6zM10.9 9.5h.6v7.5h-.6zM13 9.2c0-1.6 1.3-2.9 2.9-2.9.5 0 1 .1 1.4.3a4 4 0 0 1 7.2 2.4 2.3 2.3 0 0 1 0 4.6H13z"/>',
  applemusic:
    '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M10 16.5V8l7-1.5v7.5"/><circle cx="8.3" cy="16.5" r="1.7"/><circle cx="15.3" cy="15" r="1.7"/>',
  mixcloud:
    '<circle cx="12" cy="12" r="9.5"/><path d="M6 14.5c1.5-1.5 2.5-3 3-5M9.5 14.5v-4M13 14.5v-6M16.5 14.5v-4"/>',
  beatport:
    '<circle cx="12" cy="12" r="9.5"/><path d="M9 7.5v9h3.5a2.25 2.25 0 0 0 0-4.5H9M9 12h3.2a2.25 2.25 0 0 0 0-4.5H9"/>',
  x: '<path d="M4 4l16 16M20 4L4 20"/>',
  facebook:
    '<path d="M15 21v-7.5h2.5l.5-3H15V8.5c0-.9.4-1.5 1.6-1.5H18V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.7 1.4-3.7 3.9v2.4H9.5v3h2.5V21z"/>',
  website:
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.5 5.6 3.5 9s-1 6.4-3.5 9c-2.5-2.6-3.5-5.6-3.5-9S9.5 5.6 12 3z"/>',
  email: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/>',
}

// Builds a standalone white SVG string for rasterising.
export function socialIconSvg(platform) {
  const markup = SOCIAL_ICON_MARKUP[platform]
  if (!markup) return null
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${markup.replaceAll('currentColor', '#FFFFFF')}</svg>`
}

// Rasterises a platform glyph to a transparent PNG data URL at high resolution for jsPDF.
export function socialIconPng(platform, pixels = 128) {
  const svg = socialIconSvg(platform)
  if (!svg) return Promise.resolve(null)
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = pixels
      canvas.height = pixels
      const context = canvas.getContext('2d')
      context.clearRect(0, 0, pixels, pixels)
      context.drawImage(image, 0, 0, pixels, pixels)
      resolve(canvas.toDataURL('image/png'))
    }
    image.onerror = () => reject(new Error(`Icon ${platform} could not be rendered`))
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  })
}
