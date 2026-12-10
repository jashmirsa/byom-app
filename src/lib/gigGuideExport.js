import { flattenModernColors } from './exportCardPng'
import { inlineExportAssets, loadExportImage, waitForExportAssets } from './exportAssets'
import { saveBlob } from './fileDelivery'

// Master canvas width in px. Height follows the card's aspect ratio so the export matches the preview.
export const GUIDE_EXPORT_WIDTH = 1080
const INK = '#09090B'
const DATA_ATTRIBUTE = 'data-gig-export'

// Mirrors the preview overlay: a bottom-to-top fade stacked under a left-to-right fade.
function drawGuideOverlay(ctx, width, height) {
  const bottomFade = ctx.createLinearGradient(0, height, 0, 0)
  bottomFade.addColorStop(0, INK)
  bottomFade.addColorStop(0.45, 'rgba(9,11,16,0)')
  ctx.fillStyle = bottomFade
  ctx.fillRect(0, 0, width, height)

  const sideFade = ctx.createLinearGradient(0, 0, width, 0)
  sideFade.addColorStop(0, INK)
  sideFade.addColorStop(0.35, 'rgba(9,11,16,0.9)')
  sideFade.addColorStop(0.8, 'rgba(9,11,16,0.3)')
  sideFade.addColorStop(1, 'rgba(9,11,16,0.15)')
  ctx.fillStyle = sideFade
  ctx.fillRect(0, 0, width, height)
}

// Cover-fits the photo (object-fit: cover with object-position), then applies the preview's zoom around the centre.
function drawArtistPhoto(ctx, img, { width, height, positionX, positionY, zoom, opacity }) {
  const cover = Math.max(width / img.naturalWidth, height / img.naturalHeight)
  const drawWidth = img.naturalWidth * cover
  const drawHeight = img.naturalHeight * cover
  const offsetX = (width - drawWidth) * (positionX / 100)
  const offsetY = (height - drawHeight) * (positionY / 100)
  const centreX = width / 2 + (offsetX + drawWidth / 2 - width / 2) * zoom
  const centreY = height / 2 + (offsetY + drawHeight / 2 - height / 2) * zoom

  ctx.save()
  ctx.globalAlpha = opacity
  ctx.drawImage(img, centreX - (drawWidth * zoom) / 2, centreY - (drawHeight * zoom) / 2, drawWidth * zoom, drawHeight * zoom)
  ctx.restore()
}

// Builds the export on a native canvas. The photo and overlay are drawn directly, so html2canvas only has to
// capture the transparent foreground (logo, title, gig list, watermark), which is composited on top.
export async function renderGigGuideCanvas(card, style) {
  const width = card.offsetWidth
  const height = card.offsetHeight
  const masterHeight = Math.round((height * GUIDE_EXPORT_WIDTH) / width)

  const master = document.createElement('canvas')
  master.width = GUIDE_EXPORT_WIDTH
  master.height = masterHeight
  const ctx = master.getContext('2d')
  ctx.fillStyle = INK
  ctx.fillRect(0, 0, GUIDE_EXPORT_WIDTH, masterHeight)

  if (style.artistPhoto) {
    let photo
    try {
      photo = await loadExportImage(style.artistPhoto)
    } catch (error) {
      throw new Error('Could not load the artist photo for export. Try re-uploading it.', { cause: error })
    }
    drawArtistPhoto(ctx, photo, {
      width: GUIDE_EXPORT_WIDTH,
      height: masterHeight,
      positionX: style.photoPosX,
      positionY: style.photoPosY,
      zoom: style.photoZoom,
      opacity: style.photoOpacity / 100,
    })
    drawGuideOverlay(ctx, GUIDE_EXPORT_WIDTH, masterHeight)
  }

  // The photo and overlay layers are removed from the clone (they are already on the master), and the root is made transparent.
  card.setAttribute(DATA_ATTRIBUTE, '')
  card.querySelector(':scope > img[aria-hidden="true"]')?.remove()
  card.querySelector(':scope > div[aria-hidden="true"]')?.remove()

  await inlineExportAssets(card)
  await waitForExportAssets(card)

  const { default: html2canvas } = await import('html2canvas')
  const foreground = await html2canvas(card, {
    backgroundColor: null,
    scale: GUIDE_EXPORT_WIDTH / width,
    useCORS: true,
    width,
    height,
    onclone: (doc) => {
      const root = doc.querySelector(`[${DATA_ATTRIBUTE}]`)
      if (root) root.style.background = 'transparent'
      flattenModernColors(doc)
    },
  })
  ctx.drawImage(foreground, 0, 0, GUIDE_EXPORT_WIDTH, masterHeight)
  return master
}

export async function downloadGigGuidePng(canvas, filename) {
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((result) => (result ? resolve(result) : reject(new Error('PNG export failed'))), 'image/png')
  })
  await saveBlob(blob, filename)
}
