// Draws a logo data URL into a jsPDF page, scaled to fit the box without distortion. Returns the drawn height.
export function drawPdfLogo(doc, dataUrl, { x, y, maxWidth, maxHeight, align = 'left' }) {
  const { width: pxWidth, height: pxHeight } = doc.getImageProperties(dataUrl)
  const scale = Math.min(maxWidth / pxWidth, maxHeight / pxHeight)
  const width = pxWidth * scale
  const height = pxHeight * scale
  const left = align === 'right' ? x - width : x
  const format = dataUrl.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG'
  doc.addImage(dataUrl, format, left, y, width, height)
  return height
}

// Invoices inherit the Brand Kit logo unless a separate invoice logo override is set.
export function resolveInvoiceDetails(details, brandLogo) {
  return { ...details, logoDataUrl: details.logoDataUrl || brandLogo || '' }
}
