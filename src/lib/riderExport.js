import { withExportClone } from './fileDelivery'
import { renderElementToCanvas } from './exportCardPng'
import { downloadGigGuidePng } from './gigGuideExport'
import { downloadGigGuidePdf, gigGuideFileName } from './gigGuidePdf'

// Matches the on-screen card width, so every export has the same layout at any pixel ratio.
export const RIDER_EXPORT_WIDTH = 720

const PDF_SCALE = 2

function riderFileName(title, extension) {
  return gigGuideFileName(title || 'rider', extension)
}

// Renders a detached, fixed-width clone so the export ignores the preview's responsive size.
function renderRiderCanvas(element, scale) {
  return withExportClone(element, RIDER_EXPORT_WIDTH, (clone) => renderElementToCanvas(clone, scale))
}

// Fonts and logo images must finish loading before the off-screen card is rasterised.
export async function waitForCard(element) {
  await document.fonts?.ready
  await Promise.all(
    [...element.querySelectorAll('img')].map((img) =>
      img.complete
        ? null
        : new Promise((resolve) => {
            img.addEventListener('load', resolve, { once: true })
            img.addEventListener('error', resolve, { once: true })
          }),
    ),
  )
  await new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

export async function exportRiderPng(element, title, scale) {
  const canvas = await renderRiderCanvas(element, scale)
  await downloadGigGuidePng(canvas, riderFileName(title, 'png'))
}

export async function exportRiderPdf(element, title) {
  const canvas = await renderRiderCanvas(element, PDF_SCALE)
  await downloadGigGuidePdf(canvas, title || 'rider')
}
