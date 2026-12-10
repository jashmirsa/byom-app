import { saveBlob } from './fileDelivery'
import { exportPixelRatio, inlineExportAssets, waitForExportAssets } from './exportAssets'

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
