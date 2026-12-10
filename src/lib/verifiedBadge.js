// Brand colour for the blue verified tick (matches the VerifiedBadge component).
export const VERIFIED_COLOR_RGB = [32, 213, 236]

const BADGE_PX = 64
let badgeDataUrl = null

// Same circular tick as the VerifiedBadge component, rasterised to a 64px PNG so html2canvas
// renders it reliably on mobile (inline SVG and SVG data URIs were cropped there).
export function getVerifiedBadgeDataUrl() {
  if (badgeDataUrl) return badgeDataUrl
  const canvas = document.createElement('canvas')
  canvas.width = BADGE_PX
  canvas.height = BADGE_PX
  const ctx = canvas.getContext('2d')
  // Coordinates below are the 24-unit SVG design scaled to 64px.
  const scale = BADGE_PX / 24
  const gradient = ctx.createLinearGradient(0, 0, BADGE_PX, BADGE_PX)
  gradient.addColorStop(0, '#20D5EC')
  gradient.addColorStop(1, '#00B2FF')
  ctx.fillStyle = gradient
  ctx.beginPath()
  ctx.arc(BADGE_PX / 2, BADGE_PX / 2, BADGE_PX / 2, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2.2 * scale
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(7.4 * scale, 12.3 * scale)
  ctx.lineTo(10.4 * scale, 15.3 * scale)
  ctx.lineTo(16.6 * scale, 8.9 * scale)
  ctx.stroke()
  badgeDataUrl = canvas.toDataURL('image/png')
  return badgeDataUrl
}

// Draws a vector verified badge (filled circle with a white check) centred on cx, cy.
// r is the radius in jsPDF units (points).
export function drawVerifiedBadge(doc, cx, cy, r) {
  doc.setFillColor(...VERIFIED_COLOR_RGB)
  doc.circle(cx, cy, r, 'F')
  doc.setDrawColor(255, 255, 255)
  doc.setLineWidth(r * 0.22)
  doc.setLineCap(1)
  doc.line(cx - r * 0.45, cy + r * 0.02, cx - r * 0.12, cy + r * 0.36)
  doc.line(cx - r * 0.12, cy + r * 0.36, cx + r * 0.48, cy - r * 0.34)
  doc.setLineCap(0)
}
