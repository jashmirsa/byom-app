import { saveBlob } from './fileDelivery'

export function gigGuideFileName(title, extension) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${slug || 'gig-guide'}.${extension}`
}

// Embeds the composited master canvas, so the PDF matches the PNG and the preview.
export async function downloadGigGuidePdf(canvas, title) {
  const { jsPDF } = await import('jspdf')
  const width = canvas.width
  const height = canvas.height
  const doc = new jsPDF({ unit: 'px', format: [width, height], orientation: height > width ? 'portrait' : 'landscape' })
  doc.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, width, height)
  await saveBlob(doc.output('blob'), gigGuideFileName(title, 'pdf'))
}
