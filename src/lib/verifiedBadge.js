// Brand colour for the blue verified tick (matches the VerifiedBadge component).
export const VERIFIED_COLOR_RGB = [32, 213, 236]

// Same circular tick as the VerifiedBadge component, as an image so html2canvas can rasterise it.
const VERIFIED_BADGE_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#20D5EC"/><stop offset="1" stop-color="#00B2FF"/></linearGradient></defs><circle cx="12" cy="12" r="12" fill="url(#g)"/><path d="M7.4 12.3l3 3 6.2-6.4" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
export const VERIFIED_BADGE_SRC = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(VERIFIED_BADGE_SVG)}`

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
