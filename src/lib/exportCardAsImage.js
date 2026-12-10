/**
 * Exports a DOM element to a pixel-accurate, high-DPI PNG image.
 * Handles CORS-safe image inlining, font readiness, layout expansion, and clean UI filtering.
 */
import { saveBlob } from './fileDelivery'
import { exportPixelRatio, inlineExportAssets, waitForExportAssets } from './exportAssets'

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

  const { toBlob } = await import('html-to-image')

  let restoreAssets
  let layoutOriginals

  try {
    // Inline images and CSS backgrounds as data URLs, then wait until everything is decoded
    restoreAssets = await inlineExportAssets(element)
    await waitForExportAssets(element)

    // Expand layout to show full content (remove truncation/clipping)
    layoutOriginals = expandLayout(element)

    // Lock the output size so mobile viewport scaling cannot shift or clip the card
    const width = element.offsetWidth
    const height = element.offsetHeight

    // Export with high pixel ratio and dark background
    const blob = await toBlob(element, {
      width,
      height,
      pixelRatio: exportPixelRatio(width, height, 3),
      // Every asset is already a data: URL, so cache-busting query strings are unnecessary.
      cacheBust: false,
      backgroundColor: '#0D0E12',
      filter: (node) => {
        // Exclude elements marked with data-export-ignore
        if (node.getAttribute?.('data-export-ignore') === 'true') {
          return false
        }
        return true
      },
    })
    if (!blob) throw new Error('PNG export failed')

    await saveBlob(blob, filename)
  } finally {
    // Always restore original state, even if export failed
    if (restoreAssets) {
      restoreAssets()
    }
    if (layoutOriginals) {
      restoreLayout(layoutOriginals)
    }
  }
}

export default exportCardAsImage
