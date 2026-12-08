// Rasterises a DOM element to a PNG download. html2canvas is loaded on demand to keep the main bundle small.
export async function renderElementToCanvas(element, scale = 2) {
  if (!element) throw new Error('Nothing to export')
  const { default: html2canvas } = await import('html2canvas')
  return html2canvas(element, { backgroundColor: null, scale, useCORS: true })
}

export async function downloadElementAsPng(element, filename, { scale = 2 } = {}) {
  const canvas = await renderElementToCanvas(element, scale)
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((result) => (result ? resolve(result) : reject(new Error('PNG export failed'))), 'image/png')
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
