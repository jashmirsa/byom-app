import { formatInvoiceDate, formatInvoiceMoney, getEffectiveStatus, getInvoiceSubject, lineTotal, resolveReference } from './invoices'
import { startOfToday, toIsoDate } from './format'

const MARGIN = 48

// RGB triplets per accent. Dark matches the app's #09090B surface.
const PALETTES = {
  dark: { page: [9, 9, 11], text: [255, 255, 255], muted: [161, 161, 170], rule: [63, 63, 70], headFill: [24, 24, 27], headText: [255, 255, 255], cardFill: [20, 20, 23], cardRule: [48, 48, 54] },
  light: { page: [255, 255, 255], text: [24, 24, 27], muted: [113, 113, 122], rule: [228, 228, 231], headFill: [244, 244, 245], headText: [24, 24, 27], cardFill: [250, 250, 250], cardRule: [228, 228, 231] },
  mono: { page: [255, 255, 255], text: [0, 0, 0], muted: [82, 82, 91], rule: [0, 0, 0], headFill: [0, 0, 0], headText: [255, 255, 255], cardFill: [255, 255, 255], cardRule: [0, 0, 0] },
}

function businessLines(details, template) {
  return [
    details.address,
    [details.city].filter(Boolean).join(', '),
    details.cell,
    details.email,
    details.website,
    template.showTax && details.vatNumber ? `VAT ${details.vatNumber}` : '',
  ].filter(Boolean)
}

// Stored logos are public URLs; jsPDF needs a data URL to read their dimensions.
async function logoAsDataUrl(src) {
  if (!src || src.startsWith('data:')) return src ?? ''
  try {
    const blob = await (await fetch(src)).blob()
    return await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
  } catch {
    return ''
  }
}

// Lazy-loads jsPDF so the main bundle stays small, matching gigGuidePdf.js.
export async function downloadInvoicePdf({ record, details: rawDetails, template }) {
  const { jsPDF } = await import('jspdf')
  const details = { ...rawDetails, logoDataUrl: await logoAsDataUrl(rawDetails.logoDataUrl) }
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const width = doc.internal.pageSize.getWidth()
  const height = doc.internal.pageSize.getHeight()
  const palette = PALETTES[template.accent] ?? PALETTES.dark
  const status = getEffectiveStatus(record, toIsoDate(startOfToday()))
  const money = (amount) => formatInvoiceMoney(amount, record.currency)
  const leftX = MARGIN
  const rightX = width - MARGIN
  const centerX = width / 2
  const priceX = rightX - 88
  const qtyX = rightX - 170
  const descWidth = qtyX - 24 - leftX
  let y = MARGIN

  const text = (value, x, baseline, { size = 9, style = 'normal', color = palette.text, align = 'left' } = {}) => {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    doc.setTextColor(...color)
    doc.text(String(value), x, baseline, { align })
  }

  const paintPage = () => {
    doc.setFillColor(...palette.page)
    doc.rect(0, 0, width, height, 'F')
  }

  const drawRule = (x1, x2, lineY, weight = 0.5, color = palette.rule) => {
    doc.setDrawColor(...color)
    doc.setLineWidth(weight)
    doc.line(x1, lineY, x2, lineY)
  }

  const drawTableHeader = () => {
    doc.setFillColor(...palette.headFill)
    doc.rect(leftX, y, rightX - leftX, 22, 'F')
    const baseline = y + 14
    text('DESCRIPTION', leftX + 8, baseline, { size: 8, style: 'bold', color: palette.headText })
    text('QTY', qtyX, baseline, { size: 8, style: 'bold', color: palette.headText, align: 'right' })
    text('UNIT PRICE', priceX, baseline, { size: 8, style: 'bold', color: palette.headText, align: 'right' })
    text('TOTAL', rightX - 8, baseline, { size: 8, style: 'bold', color: palette.headText, align: 'right' })
    y += 22
  }

  // Starts a new page when the next block would overflow, repainting background and table header.
  const ensureSpace = (needed, withTableHeader = false) => {
    if (y + needed <= height - MARGIN) return
    doc.addPage()
    paintPage()
    y = MARGIN
    if (withTableHeader) drawTableHeader()
  }

  paintPage()

  // Header: business block and invoice title. Layout follows the template's header alignment.
  const bizSide = template.headerAlign === 'right' ? 'right' : template.headerAlign === 'center' ? 'center' : 'left'
  const docSide = template.headerAlign === 'left' ? 'right' : template.headerAlign === 'right' ? 'left' : 'center'
  const xFor = (side) => (side === 'left' ? leftX : side === 'right' ? rightX : centerX)
  const headerTop = y
  let bizCursor = headerTop

  if (template.showLogo && details.logoDataUrl) {
    const { width: pxWidth, height: pxHeight } = doc.getImageProperties(details.logoDataUrl)
    const logoHeight = 44
    const logoWidth = (pxWidth / pxHeight) * logoHeight
    const logoX = bizSide === 'left' ? leftX : bizSide === 'right' ? rightX - logoWidth : centerX - logoWidth / 2
    doc.addImage(details.logoDataUrl, 'PNG', logoX, bizCursor, logoWidth, logoHeight)
    bizCursor += logoHeight + 6
  }
  if (details.businessName) {
    bizCursor += 16
    text(details.businessName, xFor(bizSide), bizCursor, { size: 14, style: 'bold', align: bizSide })
  }
  for (const line of businessLines(details, template)) {
    bizCursor += 13
    text(line, xFor(bizSide), bizCursor, { size: 9, color: palette.muted, align: bizSide })
  }
  const bizEnd = bizCursor

  const docTop = template.headerAlign === 'center' ? bizEnd + 22 : headerTop
  let docCursor = docTop + 22
  text('INVOICE', xFor(docSide), docCursor, { size: 22, style: 'bold', align: docSide })
  docCursor += 16
  text(record.number, xFor(docSide), docCursor, { size: 11, style: 'bold', align: docSide })
  docCursor += 14
  text(getInvoiceSubject(record), xFor(docSide), docCursor, { size: 9.5, color: palette.muted, align: docSide })
  docCursor += 14
  text(status.toUpperCase(), xFor(docSide), docCursor, { size: 8, color: palette.muted, align: docSide })

  y = Math.max(bizEnd, docCursor) + 22
  drawRule(leftX, rightX, y, 0.6)
  y += 24

  // Bill to and issue details.
  const metaX = centerX + 40
  text('BILL TO', leftX, y, { size: 8, style: 'bold', color: palette.muted })
  text('ISSUE DETAILS', metaX, y, { size: 8, style: 'bold', color: palette.muted })
  const clientRows = [
    record.client.name,
    record.client.company,
    record.client.email,
    ...doc.splitTextToSize(record.client.address || '', 220),
  ].filter(Boolean)
  clientRows.forEach((line, index) => {
    const isName = index === 0
    text(line, leftX, y + 18 + index * 13, {
      size: isName ? 11 : 9,
      style: isName ? 'bold' : 'normal',
      color: isName ? palette.text : palette.muted,
    })
  })
  const metaRows = [
    ['Issue date', formatInvoiceDate(record.issueDate)],
    ['Due date', formatInvoiceDate(record.dueDate)],
    ['Currency', record.currency],
    ['Status', status],
  ]
  metaRows.forEach(([label, value], index) => {
    const rowY = y + 18 + index * 16
    text(label, metaX, rowY, { size: 9, color: palette.muted })
    text(value, rightX, rowY, { size: 9, style: 'bold', align: 'right' })
  })
  y = Math.max(y + 18 + clientRows.length * 13, y + 18 + metaRows.length * 16) + 26

  // Line items table.
  ensureSpace(22, false)
  drawTableHeader()
  record.lineItems.forEach((item) => {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    const descLines = doc.splitTextToSize(item.description, descWidth)
    const rowHeight = descLines.length * 13 + 10
    ensureSpace(rowHeight, true)
    descLines.forEach((line, index) => {
      text(line, leftX + 8, y + 14 + index * 13, { size: 9.5 })
    })
    const baseline = y + 14
    text(item.qty, qtyX, baseline, { size: 9.5, align: 'right' })
    text(money(item.unitPrice), priceX, baseline, { size: 9.5, align: 'right' })
    text(money(lineTotal(item)), rightX - 8, baseline, { size: 9.5, align: 'right' })
    y += rowHeight
    drawRule(leftX, rightX, y)
  })

  // Totals block.
  y += 18
  const totalRows = [['Subtotal', money(record.subtotal)]]
  if (record.discount > 0) totalRows.push(['Discount', `- ${money(record.discount)}`])
  if (record.taxPercent > 0) totalRows.push([`Tax (${record.taxPercent}%)`, money(record.taxAmount)])
  totalRows.forEach(([label, value]) => {
    ensureSpace(16)
    text(label, priceX, y, { size: 9, color: palette.muted, align: 'right' })
    text(value, rightX, y, { size: 9, align: 'right' })
    y += 16
  })
  ensureSpace(34)
  y += 4
  drawRule(priceX - 60, rightX, y, 0.8)
  text('TOTAL', priceX, y + 16, { size: 10, style: 'bold', align: 'right' })
  text(money(record.total), rightX, y + 17, { size: 12, style: 'bold', align: 'right' })
  y += 34

  // Banking details, pulled from the record snapshot.
  if (record.showBanking && template.showBanking) {
    const reference = resolveReference(details.referenceFormat, record.number, {
      clientName: record.client.name,
      artistName: details.businessName,
    })
    const bankingRows = [
      ['Bank', record.banking.bankName],
      ['Account holder', record.banking.accountHolder],
      ['Account number', record.banking.accountNumber],
      ['Account type', record.banking.accountType],
      ['Branch code', record.banking.branchCode],
      ['Reference', reference],
    ].filter(([, value]) => value)
    const boxHeight = 28 + bankingRows.length * 14
    const boxWidth = 300
    const boxX = centerX - boxWidth / 2
    ensureSpace(boxHeight + 18)
    y += 8
    doc.setFillColor(...palette.cardFill)
    doc.setDrawColor(...palette.cardRule)
    doc.setLineWidth(0.5)
    doc.roundedRect(boxX, y, boxWidth, boxHeight, 6, 6, 'FD')
    text('BANKING DETAILS', boxX + 12, y + 16, { size: 7, style: 'bold', color: palette.muted })
    let rowY = y + 30
    bankingRows.forEach(([label, value]) => {
      text(label, boxX + 12, rowY, { size: 8, color: palette.muted })
      text(value, boxX + 117, rowY, { size: 8 })
      rowY += 14
    })
    y += boxHeight + 10
  }

  if (template.showNotes && record.notes) {
    const noteLines = doc.splitTextToSize(record.notes, rightX - leftX)
    ensureSpace(30 + noteLines.length * 12)
    y += 8
    text('NOTES', leftX, y, { size: 8, style: 'bold', color: palette.muted })
    y += 16
    noteLines.forEach((line) => {
      text(line, leftX, y, { size: 9 })
      y += 12
    })
  }

  const footer = template.footerMessage || details.footerTerms
  if (footer) {
    const footerLines = doc.splitTextToSize(footer, width - MARGIN * 2)
    footerLines.forEach((line, index) => {
      text(line, centerX, height - 36 - (footerLines.length - 1 - index) * 11, {
        size: 8,
        color: palette.muted,
        align: 'center',
      })
    })
  }

  doc.save(`${record.number}.pdf`)
}
