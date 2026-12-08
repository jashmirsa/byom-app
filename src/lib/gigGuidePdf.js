import { renderElementToCanvas } from './exportCardPng'
import { saveBlob } from './fileDelivery'

export function gigGuideFileName(title, extension) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${slug || 'gig-guide'}.${extension}`
}

// Embeds the rendered card at 3x so the PDF matches the preview, including the photo fade and logo.
export async function downloadGigGuidePdf(element, title) {
  const canvas = await renderElementToCanvas(element, 3)
  const { jsPDF } = await import('jspdf')
  const width = element.offsetWidth
  const height = element.offsetHeight
  const doc = new jsPDF({ unit: 'px', format: [width, height], orientation: height > width ? 'portrait' : 'landscape' })
  doc.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, width, height)
  await saveBlob(doc.output('blob'), gigGuideFileName(title, 'pdf'))
}
