import { saveBlob } from './fileDelivery'
import { exportPixelRatio, inlineExportAssets, waitForExportAssets } from './exportAssets'

// html2canvas cannot parse oklch(), lab(), lch(), oklab() or color-mix(). Tailwind v4 emits these for its palette,
// and inherited computed values (such as body text colour) can carry them, so the cloned document is rewritten to rgba().
const MODERN_COLOR = /(?:color-mix|oklch|oklab|lch|lab|color)\((?:[^()]|\([^()]*\))*\)/g
const COLOR_PROPERTIES = [
  'color',
  'background-color',
  'background-image',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline-color',
  'text-decoration-color',
  'column-rule-color',
  'caret-color',
  'fill',
  'stroke',
  'box-shadow',
  'text-shadow',
]

let colorContext = null

// The canvas parser understands every CSS colour syntax, so reading back a pixel gives the sRGB value.
function toRgba(color) {
  if (!colorContext) colorContext = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  colorContext.clearRect(0, 0, 1, 1)
  colorContext.fillStyle = 'rgba(0, 0, 0, 0)'
  colorContext.fillStyle = color
  colorContext.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = colorContext.getImageData(0, 0, 1, 1).data
  return a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`
}

// Pins modern colour values to rgba() inline on every element of the cloned document, so html2canvas never sees them.
export function flattenModernColors(doc) {
  const view = doc.defaultView
  if (!view) return
  for (const element of [doc.documentElement, ...doc.querySelectorAll('*')]) {
    const computed = view.getComputedStyle(element)
    for (const property of COLOR_PROPERTIES) {
      const value = computed.getPropertyValue(property)
      const replaced = value ? value.replace(MODERN_COLOR, toRgba) : value
      if (replaced && replaced !== value) element.style.setProperty(property, replaced, 'important')
    }
  }
}

// Rasterises a DOM element to a PNG download. html2canvas is loaded on demand to keep the main bundle small.
export async function renderElementToCanvas(element, scale = 2) {
  if (!element) throw new Error('Nothing to export')
  const { default: html2canvas } = await import('html2canvas')
  const restoreAssets = await inlineExportAssets(element)
  try {
    await waitForExportAssets(element)
    const width = element.offsetWidth
    const height = element.offsetHeight
    return await html2canvas(element, {
      backgroundColor: null,
      scale: exportPixelRatio(width, height, scale),
      useCORS: true,
      width,
      height,
      onclone: (clonedDoc) => flattenModernColors(clonedDoc),
    })
  } finally {
    restoreAssets()
  }
}

export async function downloadElementAsPng(element, filename, { scale = 2 } = {}) {
  const canvas = await renderElementToCanvas(element, scale)
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((result) => (result ? resolve(result) : reject(new Error('PNG export failed'))), 'image/png')
  })
  await saveBlob(blob, filename)
}
