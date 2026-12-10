import { KIT_LINK_FIELDS, isHeroPhoto, slugify, youtubeWatchUrl } from './media'
import { drawPdfLogo } from './brandLogo'
import { socialIconPng } from './socialIcons'
import { drawVerifiedBadge } from './verifiedBadge'

const MARGIN = 48
const FOOTER_OFFSET = 24

// Helvetica is the built-in PDF font; the on-screen Unbounded display face is not embedded.
const PALETTES = {
  dark: { page: [6, 7, 9], text: [255, 255, 255], muted: [161, 161, 170], card: [20, 21, 25], badge: [44, 45, 51] },
  light: { page: [255, 255, 255], text: [24, 24, 27], muted: [113, 113, 122], card: [244, 244, 245], badge: [24, 24, 27] },
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Image failed to load'))
    image.src = src
  })
}

// Crops to the target aspect ratio: centred horizontally, top-aligned vertically (object-top).
// Throws if the canvas is tainted by a cross-origin image, so callers can fall back.
async function cropToCover(src, width, height) {
  const image = await loadImage(src)
  const ratio = width / height
  let sourceWidth = image.naturalWidth
  let sourceHeight = image.naturalHeight
  if (sourceWidth / sourceHeight > ratio) sourceWidth = sourceHeight * ratio
  else sourceHeight = sourceWidth / ratio
  const offsetX = (image.naturalWidth - sourceWidth) / 2
  const scale = Math.min(1, 1600 / sourceWidth)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(sourceWidth * scale)
  canvas.height = Math.round(sourceHeight * scale)
  canvas.getContext('2d').drawImage(image, offsetX, 0, sourceWidth, sourceHeight, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.9)
}

export async function downloadPressKitPdf({ kit, role, photos, mixes, verified = false, logo = '', mediaOnly = false }) {
  const { jsPDF } = await import('jspdf')
  const palette = PALETTES[kit.theme] ?? PALETTES.dark
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const contentWidth = pageWidth - MARGIN * 2
  const bottomLimit = pageHeight - MARGIN
  const highlights = kit.highlights[role] ?? []
  const tags = kit.tags[role] ?? []
  const roleLabel = role === 'dj' ? 'Artist / DJ' : 'Creator'
  let y = MARGIN

  const paintPage = () => {
    doc.setFillColor(...palette.page)
    doc.rect(0, 0, pageWidth, pageHeight, 'F')
  }

  const newPage = () => {
    doc.addPage()
    paintPage()
    y = MARGIN
  }

  const ensureSpace = (height) => {
    if (y + height > bottomLimit) newPage()
  }

  const setStyle = (size, { bold = false, color = palette.text } = {}) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(size)
    doc.setTextColor(...color)
  }

  const writeText = (text, { size = 10.5, bold = false, color = palette.text, lineHeight = 1.45, gap = 0 } = {}) => {
    if (!text) return
    setStyle(size, { bold, color })
    const lines = doc.splitTextToSize(text, contentWidth)
    for (const line of lines) {
      ensureSpace(size * lineHeight)
      doc.text(line, MARGIN, y + size)
      y += size * lineHeight
    }
    y += gap
  }

  const sectionTitle = (label) => {
    y += 18
    ensureSpace(30)
    writeText(label.toUpperCase(), { size: 9, bold: true, color: palette.muted, gap: 8 })
  }

  // Places one photo into a box, cropped to fill it. Falls back to letterboxing if cropping is blocked.
  const drawPhoto = async (photo, x, top, width, height) => {
    try {
      const cropped = await cropToCover(photo.dataUrl, width, height)
      doc.addImage(cropped, 'JPEG', x, top, width, height)
      return
    } catch {
      // Fall through to letterboxed placement.
    }
    const scale = Math.min(width / photo.width, height / photo.height)
    const drawWidth = photo.width * scale
    const drawHeight = photo.height * scale
    doc.addImage(photo.dataUrl, 'JPEG', x + (width - drawWidth) / 2, top + (height - drawHeight) / 2, drawWidth, drawHeight)
  }

  // Single photo or the lead of a 3-photo set spans full width; the rest sit two per row.
  const drawPressPhotos = async () => {
    const gap = 12
    const cellWidth = (contentWidth - gap) / 2
    const gridHeight = 230
    const heroHeight = photos.length === 1 ? 360 : 260
    let row = []

    const flushRow = async () => {
      if (row.length === 0) return
      ensureSpace(gridHeight + gap)
      for (const [column, photo] of row.entries()) {
        await drawPhoto(photo, MARGIN + column * (cellWidth + gap), y, cellWidth, gridHeight)
      }
      y += gridHeight + gap
      row = []
    }

    for (const [index, photo] of photos.entries()) {
      if (isHeroPhoto(index, photos.length)) {
        await flushRow()
        ensureSpace(heroHeight + gap)
        await drawPhoto(photo, MARGIN, y, contentWidth, heroHeight)
        y += heroHeight + gap
      } else {
        row.push(photo)
        if (row.length === 2) await flushRow()
      }
    }
    await flushRow()
  }

  // Monochrome platform glyph on a filled disc, followed by a line of text.
  const writeIconRow = async (platform, text) => {
    ensureSpace(18)
    const discSize = 12
    doc.setFillColor(...palette.badge)
    doc.circle(MARGIN + discSize / 2, y + discSize / 2, discSize / 2, 'F')
    const icon = await socialIconPng(platform, 128).catch(() => null)
    if (icon) doc.addImage(icon, 'PNG', MARGIN + 2.5, y + 2.5, 7, 7)
    setStyle(10)
    doc.text(doc.splitTextToSize(text, contentWidth - 20)[0], MARGIN + 18, y + 9)
    y += 18
  }

  paintPage()
  if (logo && !mediaOnly) {
    y += drawPdfLogo(doc, logo, { x: MARGIN, y, maxWidth: 200, maxHeight: 56 }) + 18
  }
  const nameY = y
  const nameLabel = kit.displayName.toUpperCase()
  writeText(nameLabel, { size: 36, bold: true, lineHeight: 1.1, gap: 4 })
  if (verified) {
    setStyle(36, { bold: true })
    drawVerifiedBadge(doc, MARGIN + doc.getTextWidth(nameLabel) + 22, nameY + 22, 10)
  }
  if (!mediaOnly) {
    writeText(kit.tagline, { size: 13, color: palette.muted, gap: 6 })
  const subline = [roleLabel, kit.location].filter(Boolean).join(' · ')
  writeText(subline, { size: 9.5, color: palette.muted, gap: 12 })
  }
  doc.setDrawColor(...palette.muted)
  doc.setLineWidth(0.6)
  doc.line(MARGIN, y, pageWidth - MARGIN, y)
  y += 16

  if (!mediaOnly && (kit.shortBio || kit.fullBio)) {
    sectionTitle('About')
    writeText(kit.shortBio, { size: 14, bold: true, lineHeight: 1.35, gap: 8 })
    writeText(kit.fullBio, { size: 10.5, gap: 4 })
  }

  if (!mediaOnly && highlights.length) {
    sectionTitle('Highlights')
    const columns = 3
    const gap = 10
    const cellWidth = (contentWidth - gap * (columns - 1)) / columns
    const cellHeight = 58
    for (let index = 0; index < highlights.length; index += columns) {
      ensureSpace(cellHeight + gap)
      highlights.slice(index, index + columns).forEach((item, column) => {
        const x = MARGIN + column * (cellWidth + gap)
        doc.setFillColor(...palette.card)
        doc.roundedRect(x, y, cellWidth, cellHeight, 8, 8, 'F')
        setStyle(16, { bold: true })
        doc.text(doc.splitTextToSize(String(item.value), cellWidth - 24)[0], x + 12, y + 26)
        setStyle(8, { color: palette.muted })
        doc.text(doc.splitTextToSize(item.label.toUpperCase(), cellWidth - 24)[0], x + 12, y + 44)
      })
      y += cellHeight + gap
    }
  }

  if (!mediaOnly && tags.length) {
    sectionTitle(role === 'dj' ? 'Genres' : 'Content niche')
    writeText(tags.join('   |   '), { size: 10, color: palette.muted })
  }

  if (photos.length) {
    sectionTitle('Press photos')
    await drawPressPhotos()
  }

  if (!mediaOnly && mixes.length) {
    sectionTitle('Featured mixes')
    mixes.forEach((mix) => {
      writeText(mix.title, { size: 11, bold: true })
      writeText(`${mix.genre || 'Mix'} · ${mix.duration || 'Duration TBC'}`, { size: 9, color: palette.muted })
      writeText(youtubeWatchUrl(mix.youtubeId), { size: 9, color: palette.muted, gap: 6 })
    })
  }

  const links = KIT_LINK_FIELDS.map((field) => ({ key: field.key, label: field.label, value: kit.links[field.key]?.trim() })).filter(
    (link) => link.value,
  )
  if (!mediaOnly && (links.length || kit.bookingEmail)) {
    sectionTitle('Links & booking')
    for (const link of links) await writeIconRow(link.key, `${link.label}: ${link.value}`)
    if (kit.bookingEmail) await writeIconRow('email', `Bookings: ${kit.bookingEmail}`)
  }

  const pageCount = doc.getNumberOfPages()
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page)
    setStyle(8, { bold: true, color: palette.muted })
    doc.text('BYOM', MARGIN, pageHeight - FOOTER_OFFSET)
    doc.text(`${page} / ${pageCount}`, pageWidth - MARGIN, pageHeight - FOOTER_OFFSET, { align: 'right' })
  }

  doc.save(`${slugify(kit.displayName) || 'artist'}-press-kit.pdf`)
}
