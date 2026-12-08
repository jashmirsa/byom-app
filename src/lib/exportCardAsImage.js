/**
 * Exports a DOM element to a pixel-accurate, high-DPI PNG image.
 * Handles CORS-safe image inlining, font readiness, layout expansion, and clean UI filtering.
 */

/**
 * Converts an image URL to a data: URL by fetching as a blob
 * @param {string} src - The image source URL
 * @returns {Promise<string>} Data URL or original src if fetch fails
 */
async function imageToDataUrl(src) {
  try {
    // Skip if already a data URL
    if (src.startsWith('data:')) return src

    const response = await fetch(src, { mode: 'cors' })
    if (!response.ok) throw new Error(`Failed to fetch: ${response.status}`)

    const blob = await response.blob()
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
  } catch (error) {
    // If fetch fails, return the original src to avoid breaking the export
    console.warn(`Could not inline image ${src}:`, error.message)
    return src
  }
}

/**
 * Temporarily inlines all images in an element as data: URLs for CORS-safe export
 * @param {HTMLElement} element - The DOM element containing images
 * @returns {Promise<Map>} A map of original srcs for restoration
 */
async function inlineImages(element) {
  const images = element.querySelectorAll('img')
  const originals = new Map()

  for (const img of images) {
    const originalSrc = img.src
    if (originalSrc) {
      originals.set(img, originalSrc)
      try {
        const dataUrl = await imageToDataUrl(originalSrc)
        img.src = dataUrl
      } catch (error) {
        console.warn(`Failed to inline image ${originalSrc}:`, error.message)
      }
    }
  }

  return originals
}

/**
 * Restores original image sources
 * @param {Map} originals - Map of images to their original sources
 */
function restoreImages(originals) {
  originals.forEach((src, img) => {
    img.src = src
  })
}

/**
 * Temporarily removes layout constraints to show full content
 * @param {HTMLElement} element - The DOM element
 * @returns {Map} A map of elements to their original styles
 */
function expandLayout(element) {
  const constrained = element.querySelectorAll('[class*="line-clamp"], [class*="overflow"], [class*="max-h"]')
  const originals = new Map()

  constrained.forEach((el) => {
    // Skip if data-export-ignore is set
    if (el.getAttribute('data-export-ignore') === 'true') return

    originals.set(el, {
      className: el.className,
      style: el.getAttribute('style'),
    })

    // Remove classes that constrain content
    el.className = el.className
      .replace(/line-clamp-\d+/g, '')
      .replace(/overflow-(hidden|auto)/g, '')
      .replace(/max-h-[\w-]+/g, '')
      .trim()

    // Also clear inline styles for overflow/max-height
    const style = el.getAttribute('style') || ''
    const cleaned = style
      .replace(/overflow\s*:\s*[^;]+;?/g, '')
      .replace(/max-height\s*:\s*[^;]+;?/g, '')
      .trim()
    if (cleaned) {
      el.setAttribute('style', cleaned)
    } else {
      el.removeAttribute('style')
    }
  })

  return originals
}

/**
 * Restores original layout constraints
 * @param {Map} originals - Map of elements to their original styles
 */
function restoreLayout(originals) {
  originals.forEach(({ className, style }, el) => {
    el.className = className
    if (style) {
      el.setAttribute('style', style)
    } else {
      el.removeAttribute('style')
    }
  })
}

/**
 * Exports a DOM element to a pixel-accurate PNG image
 * @param {HTMLElement} element - The card element to export
 * @param {string} filename - The filename for the download (default: 'byom-card.png')
 * @returns {Promise<void>}
 */
export async function exportCardAsImage(element, filename = 'byom-card.png') {
  if (!element) {
    throw new Error('No element provided for export')
  }

  const { toPng } = await import('html-to-image')

  let imageOriginals
  let layoutOriginals

  try {
    // Wait for all fonts to load before capturing
    if (document.fonts?.ready) {
      await document.fonts.ready
    }

    // Inline all images to avoid CORS issues
    imageOriginals = await inlineImages(element)

    // Expand layout to show full content (remove truncation/clipping)
    layoutOriginals = expandLayout(element)

    // Export with high pixel ratio and dark background
    const dataUrl = await toPng(element, {
      pixelRatio: 3,
      cacheBust: true,
      backgroundColor: '#0D0E12',
      filter: (node) => {
        // Exclude elements marked with data-export-ignore
        if (node.getAttribute?.('data-export-ignore') === 'true') {
          return false
        }
        return true
      },
    })

    // Trigger download
    const link = document.createElement('a')
    link.href = dataUrl
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()

    // Revoke the URL after a delay to allow the download to start
    setTimeout(() => URL.revokeObjectURL(dataUrl), 1000)
  } finally {
    // Always restore original state, even if export failed
    if (imageOriginals) {
      restoreImages(imageOriginals)
    }
    if (layoutOriginals) {
      restoreLayout(layoutOriginals)
    }
  }
}

export default exportCardAsImage
