import { formatMoney } from './format'
import { drawPdfLogo } from './brandLogo'
import { formatValidUntil } from './rateCard'
import { slugify } from './media'
import { drawVerifiedBadge } from './verifiedBadge'

const MARGIN = 48
const PAGE_BG = [9, 9, 11]
const LINE = [63, 63, 70]
const FINISH_ACCENT = {
  obsidian: [228, 228, 231],
  gold: [227, 197, 138],
  titanium: [203, 213, 225],
}

// Builds a single-page dark rate card PDF with the same ledger as the on-screen card.
export async function downloadRateCardPdf({ card, role, holder }) {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const contentWidth = pageWidth - MARGIN * 2
  const accent = FINISH_ACCENT[card.finish] ?? FINISH_ACCENT.obsidian
  const services = card.services[role] ?? []
  let y = MARGIN

  doc.setFillColor(...PAGE_BG)
  doc.rect(0, 0, pageWidth, pageHeight, 'F')

  const setText = (size, { bold = false, color = [244, 244, 245] } = {}) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(size)
    doc.setTextColor(...color)
  }

  // Header row: Brand Kit logo (or brand text) on the left, card label on the right.
  if (holder.logo) {
    const logoHeight = drawPdfLogo(doc, holder.logo, { x: MARGIN, y, maxWidth: 150, maxHeight: 36 })
    setText(9, { bold: true, color: accent })
    doc.text(card.label.toUpperCase(), pageWidth - MARGIN, y + logoHeight / 2 + 3, { align: 'right' })
    y += logoHeight + 14
  } else {
    setText(9, { bold: true, color: accent })
    doc.text('B.Y.O.M', MARGIN, y + 9)
    doc.text(card.label.toUpperCase(), pageWidth - MARGIN, y + 9, { align: 'right' })
    y += 36
  }

  // Holder name with verified tick.
  setText(26, { bold: true })
  doc.text(holder.displayName, MARGIN, y + 26)
  if (holder.verified) {
    const nameWidth = doc.getTextWidth(holder.displayName)
    drawVerifiedBadge(doc, MARGIN + nameWidth + 14, y + 17, 7)
  }
  y += 40
  setText(11, { color: [212, 212, 216] })
  doc.text([holder.roleLabel, holder.location].filter(Boolean).join('  ·  '), MARGIN, y + 11)
  y += 22

  doc.setDrawColor(...LINE)
  doc.setLineWidth(0.6)
  doc.line(MARGIN, y, pageWidth - MARGIN, y)
  y += 20

  // Services ledger.
  setText(8, { bold: true, color: accent })
  doc.text('SERVICE', MARGIN, y + 8)
  doc.text('RATE', pageWidth - MARGIN, y + 8, { align: 'right' })
  y += 22

  for (const service of services) {
    const titleLines = doc.splitTextToSize(service.title, contentWidth - 130)
    const rowHeight = 18 + (service.deliverable ? 14 : 0)
    if (y + rowHeight > pageHeight - 220) break
    setText(12, { bold: true })
    doc.text(titleLines[0], MARGIN, y + 12)
    if (service.deliverable) {
      setText(9, { color: [161, 161, 170] })
      doc.text(doc.splitTextToSize(service.deliverable, contentWidth - 130)[0], MARGIN, y + 26)
    }
    setText(12, { bold: true })
    doc.text(formatMoney(service.rate, card.currency), pageWidth - MARGIN, y + 12, { align: 'right' })
    y += rowHeight + 16
    doc.setDrawColor(...LINE)
    doc.line(MARGIN, y - 8, pageWidth - MARGIN, y - 8)
  }

  if (services.length === 0) {
    setText(10, { color: [161, 161, 170] })
    doc.text('No services listed yet.', MARGIN, y + 12)
    y += 24
  }

  // Terms and footer pinned to the bottom of the page.
  const footerY = pageHeight - MARGIN
  setText(8, { color: [161, 161, 170] })
  const termLines = doc.splitTextToSize(card.terms || '', contentWidth)
  const termsTop = footerY - 60 - termLines.length * 12
  let termY = Math.max(y + 16, termsTop)
  for (const line of termLines) {
    doc.text(line, MARGIN, termY + 8)
    termY += 12
  }

  doc.setDrawColor(...LINE)
  doc.line(MARGIN, footerY - 34, pageWidth - MARGIN, footerY - 34)
  setText(9, { color: [212, 212, 216] })
  const validText = formatValidUntil(card.validUntil)
  doc.text(validText ? `Valid until ${validText}` : 'Validity on request', MARGIN, footerY - 16)
  doc.text(holder.bookingEmail || '', pageWidth - MARGIN, footerY - 16, { align: 'right' })

  doc.save(`${slugify(holder.displayName) || 'artist'}-rate-card.pdf`)
}
