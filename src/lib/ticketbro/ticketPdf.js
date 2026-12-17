import QRCode from 'qrcode'

// Builds a downloadable A4 PDF with one QR-coded pass per page. Each QR encodes the ticket's qr_token.
export async function buildTicketsPdf({ eventTitle, tickets }) {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })

  for (const [index, ticket] of tickets.entries()) {
    if (index > 0) doc.addPage()
    const qr = await QRCode.toDataURL(ticket.qrToken, { margin: 1, width: 600, errorCorrectionLevel: 'M' })
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(22)
    doc.text(eventTitle || 'TicketBro event', 20, 28)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(14)
    doc.text(ticket.tierName, 20, 40)
    doc.text(ticket.holderName || '', 20, 48)
    doc.addImage(qr, 'PNG', 20, 60, 110, 110)
    doc.setFontSize(9)
    doc.text(`Ticket ${index + 1} of ${tickets.length}`, 20, 180)
  }

  doc.save(`${(eventTitle || 'ticketbro').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-tickets.pdf`)
}
