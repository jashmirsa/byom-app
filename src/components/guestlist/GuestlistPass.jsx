import { createRef, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import QRCode from 'qrcode'
import { formatGigDate } from '../../lib/bookings'
import { renderElementToCanvas } from '../../lib/exportCardPng'
import { saveBlob } from '../../lib/fileDelivery'
import { getPassTheme } from '../../lib/passThemes'

const PASS_EXPORT_SCALE = 3
// The capture root is solid dark, so the die-cut notches can be drawn as discs in the same colour.
const CANVAS_BG = '#07080a'
const GRID_SIZE = 24
// Ticket is landscape: a 70% main body and a 30% detachable stub, split by a vertical perforation.
const PASS_WIDTH = 640
const PASS_MIN_HEIGHT = 270
const BODY_WIDTH = Math.round(PASS_WIDTH * 0.7)
const STUB_WIDTH = PASS_WIDTH - BODY_WIDTH
const NOTCH_SIZE = 24

// Cyber-grid texture as an SVG image. Images survive html2canvas reliably; repeating gradients do not.
function gridOverlaySrc(stroke) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PASS_WIDTH}" height="${PASS_MIN_HEIGHT}"><defs><pattern id="g" width="${GRID_SIZE}" height="${GRID_SIZE}" patternUnits="userSpaceOnUse"><path d="M${GRID_SIZE} 0H0V${GRID_SIZE}" fill="none" stroke="${stroke}" stroke-width="1"/></pattern></defs><rect width="${PASS_WIDTH}" height="${PASS_MIN_HEIGHT}" fill="url(#g)"/></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function initialsOf(name) {
  return (name || 'BYOM')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

// Pass props: event { title, venue, date, timeRange }, artist { name, logoSrc }, venueLogoSrc,
// guest { name, plusOnes, tier, code, serial }, qrSrc, style { theme, headerLabel, footerNote }.
// Logos must be CORS-safe or inlined before export (see captureGuestPass).
export default function GuestlistPass({ event, artist, venueLogoSrc, guest, qrSrc, style = {}, innerRef }) {
  const theme = getPassTheme(style.theme)
  const headerLabel = (style.headerLabel ?? '').trim()
  const footerNote = (style.footerNote ?? '').trim()
  const dateLabel = event.date ? formatGigDate(event.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : ''
  const serialLine = `NO. ${guest.serial || '001'}${headerLabel ? ` // ${headerLabel.toUpperCase().replace(/\s+/g, '-')}` : ''}`

  return (
    <div ref={innerRef} style={{ width: PASS_WIDTH, background: CANVAS_BG }}>
      <div
        className="relative flex overflow-hidden rounded-[28px]"
        style={{ width: PASS_WIDTH, minHeight: PASS_MIN_HEIGHT, background: theme.body, border: `1.5px solid ${theme.rule}` }}
      >
        {theme.sheen && <div aria-hidden="true" className="absolute inset-0" style={{ background: theme.sheen }} />}
        {theme.prism && <div aria-hidden="true" className="absolute inset-0" style={{ background: theme.prism }} />}
        <img aria-hidden="true" alt="" src={gridOverlaySrc(theme.scanline)} className="pointer-events-none absolute inset-0 h-full w-full object-cover" />

        <div aria-hidden="true" className="absolute inset-y-0 left-0 flex w-7 items-center justify-center">
          <span
            className="font-mono text-[9px] tracking-[0.35em] whitespace-nowrap uppercase"
            style={{ color: theme.muted, writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
          >
            BYOM VERIFIED PASS • ADMIT 1 + GUESTS
          </span>
        </div>

        <div className="relative flex flex-col gap-3 py-5 pr-6 pl-11" style={{ width: BODY_WIDTH, color: theme.ink }}>
          <header className="flex items-center justify-between gap-3">
            {artist.logoSrc ? (
              <img src={artist.logoSrc} crossOrigin="anonymous" alt="" className="object-contain w-auto max-h-10 max-w-[120px]" />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-display text-sm font-bold" style={theme.badge}>
                {initialsOf(artist.name)}
              </div>
            )}
            <div className="flex min-w-0 items-center gap-3">
              {venueLogoSrc && (
                <img src={venueLogoSrc} crossOrigin="anonymous" alt="Venue logo" className="object-contain w-auto max-h-10 max-w-[120px] shrink-0" />
              )}
              <span className="shrink-0 rounded-full px-3 py-1 font-display text-[10px] font-bold tracking-[0.2em] uppercase" style={theme.badge}>
                {guest.tier || 'Guestlist'}
              </span>
            </div>
          </header>

          <div>
            <p className="font-mono text-[10px] tracking-[0.25em] uppercase" style={{ color: theme.muted }}>{serialLine}</p>
            <h3 className="mt-1 font-display text-2xl leading-tight font-bold break-words uppercase">{event.title || 'Event'}</h3>
            {event.venue && <p className="mt-1 text-sm break-words" style={{ color: theme.muted }}>{event.venue}</p>}
          </div>

          <dl className="grid grid-cols-3 gap-3">
            <div>
              <dt className="text-[10px] tracking-widest uppercase" style={{ color: theme.muted }}>Date</dt>
              <dd className="mt-0.5 text-sm">{dateLabel || 'TBC'}</dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-widest uppercase" style={{ color: theme.muted }}>Set time</dt>
              <dd className="mt-0.5 font-display text-sm font-semibold whitespace-nowrap tabular-nums">{event.timeRange || 'TBC'}</dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-widest uppercase" style={{ color: theme.muted }}>+1s</dt>
              <dd className="mt-0.5 text-sm tabular-nums">+{guest.plusOnes ?? 0}</dd>
            </div>
          </dl>

          <div className="mt-auto border-t pt-3" style={{ borderColor: theme.rule }}>
            <p className="text-[10px] tracking-widest uppercase" style={{ color: theme.muted }}>Admit / Guest name</p>
            <p className="font-display text-xl leading-tight font-semibold break-words uppercase">{guest.name || 'Guest'}</p>
          </div>
        </div>

        <div
          className="relative flex shrink-0 flex-col items-center justify-between gap-3 px-5 py-5"
          style={{ width: STUB_WIDTH, background: theme.stub, color: theme.stubInk }}
        >
          {qrSrc && (
            <div className="flex h-36 w-36 items-center justify-center rounded-xl p-2" style={{ background: '#ffffff', border: `2px solid ${theme.qrFrame}` }}>
              <img src={qrSrc} alt={`Pass code ${guest.code}`} className="h-full w-full" />
            </div>
          )}
          <p className="font-mono text-xs tracking-[0.3em]">{guest.code}</p>
          {footerNote && (
            <p className="text-center text-[9px] leading-snug" style={{ color: theme.stubMuted }}>{footerNote}</p>
          )}
        </div>

        <div aria-hidden="true" className="absolute top-0 bottom-0 border-l-2 border-dashed" style={{ left: BODY_WIDTH, borderColor: theme.perforation }} />
        <span aria-hidden="true" className="absolute rounded-full" style={{ width: NOTCH_SIZE, height: NOTCH_SIZE, top: -NOTCH_SIZE / 2, left: BODY_WIDTH - NOTCH_SIZE / 2, background: CANVAS_BG }} />
        <span aria-hidden="true" className="absolute rounded-full" style={{ width: NOTCH_SIZE, height: NOTCH_SIZE, bottom: -NOTCH_SIZE / 2, left: BODY_WIDTH - NOTCH_SIZE / 2, background: CANVAS_BG }} />
      </div>
    </div>
  )
}

// Scales the fixed 640px pass down to fit narrow containers. Only the preview is scaled; export measures the unscaled node.
export function FitPassPreview({ children }) {
  const wrapRef = useRef(null)
  const innerRef = useRef(null)
  const [fit, setFit] = useState({ scale: 1, height: PASS_MIN_HEIGHT })

  useLayoutEffect(() => {
    const measure = () => {
      if (!wrapRef.current || !innerRef.current) return
      setFit({ scale: Math.min(1, wrapRef.current.clientWidth / PASS_WIDTH), height: innerRef.current.offsetHeight })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(wrapRef.current)
    observer.observe(innerRef.current)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={wrapRef} className="w-full overflow-hidden" style={{ height: fit.height * fit.scale }}>
      <div style={{ width: PASS_WIDTH, transform: `scale(${fit.scale})`, transformOrigin: 'top left' }}>
        <div ref={innerRef}>{children}</div>
      </div>
    </div>
  )
}

// Generates the QR as a data URL so it can be inlined into both the preview and the export.
export function buildPassQr(code) {
  return QRCode.toDataURL(code, { margin: 1, width: 240, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } })
}

// Mounts the pass off-screen, waits for its images, and returns a canvas. Used for single and bulk exports.
export async function captureGuestPass(props, scale = PASS_EXPORT_SCALE) {
  const container = document.createElement('div')
  container.style.cssText = 'position:fixed;left:-10000px;top:0;pointer-events:none;'
  document.body.appendChild(container)
  const root = createRoot(container)
  const ref = createRef()
  try {
    flushSync(() => root.render(<GuestlistPass {...props} innerRef={ref} />))
    return await renderElementToCanvas(ref.current, scale)
  } finally {
    root.unmount()
    container.remove()
  }
}

export function passFileName(guestName, passCode, extension) {
  const slug = String(guestName || 'guest')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${slug || 'guest'}-${passCode}.${extension}`
}

export async function downloadPassPng(canvas, filename) {
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((result) => (result ? resolve(result) : reject(new Error('PNG export failed'))), 'image/png')
  })
  await saveBlob(blob, filename)
}

async function createPassPdf(canvas) {
  const { jsPDF } = await import('jspdf')
  const width = canvas.width / PASS_EXPORT_SCALE
  const height = canvas.height / PASS_EXPORT_SCALE
  const doc = new jsPDF({ unit: 'px', format: [width, height], orientation: height > width ? 'portrait' : 'landscape' })
  doc.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, width, height)
  return doc
}

export async function downloadPassPdf(canvas, filename) {
  const doc = await createPassPdf(canvas)
  await saveBlob(doc.output('blob'), filename)
}

// Captures one guest's pass once and returns raw base64 PNG and PDF for email attachments.
export async function capturePassAssets(props) {
  const canvas = await captureGuestPass(props)
  const doc = await createPassPdf(canvas)
  return {
    pngBase64: canvas.toDataURL('image/png').split(',')[1],
    pdfBase64: doc.output('datauristring').split(',')[1],
  }
}
