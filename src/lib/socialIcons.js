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
  x: '<path fill="currentColor" stroke="none" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>',
  facebook:
    '<path fill="currentColor" stroke="none" d="M15 21v-7.5h2.5l.5-3H15V8.5c0-.9.4-1.5 1.6-1.5H18V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.7 1.4-3.7 3.9v2.4H9.5v3h2.5V21z"/>',
  whatsapp:
    '<path fill="currentColor" stroke="none" d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.05 21.79h0a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26C2.14 6.52 6.58 2.09 12.04 2.09c2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88zM20.46 3.49A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h0c6.55 0 11.89-5.34 11.89-11.89a11.8 11.8 0 0 0-3.48-8.42z"/>',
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
