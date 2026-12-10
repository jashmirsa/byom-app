import { createRef } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import QRCode from 'qrcode'
import { formatGigDate } from '../../lib/bookings'
import { renderElementToCanvas } from '../../lib/exportCardPng'
import { saveBlob } from '../../lib/fileDelivery'

const TIER_TONES = {
  VIP: 'border-[var(--byom-accent)]/50 bg-[var(--byom-accent)]/15 text-[var(--byom-accent)]',
  Backstage: 'border-amber-200/40 bg-amber-200/10 text-amber-100',
  Guestlist: 'border-white/20 bg-white/10 text-zinc-200',
}

const PASS_EXPORT_SCALE = 3

function initialsOf(name) {
  return (name || 'BYOM')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

// Pass props: event { title, venue, date, timeRange }, artist { name, logoSrc }, venueLogoSrc,
// guest { name, plusOnes, tier, code }, qrSrc. Logos must be CORS-safe or inlined before export (see captureGuestPass).
export default function GuestlistPass({ event, artist, venueLogoSrc, guest, qrSrc, innerRef }) {
  const dateLabel = event.date ? formatGigDate(event.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : ''
  const tierTone = TIER_TONES[guest.tier] ?? TIER_TONES.Guestlist

  return (
    <div
      ref={innerRef}
      className="relative w-[360px] overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-b from-zinc-900 to-zinc-950 text-white shadow-2xl"
    >
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-[var(--byom-accent)]" />

      <header className="flex items-center justify-between gap-3 px-5 pt-6">
        <div className="flex min-w-0 items-center gap-2.5">
          {artist.logoSrc ? (
            <img src={artist.logoSrc} crossOrigin="anonymous" alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--byom-accent)] font-display text-sm font-bold text-black">
              {initialsOf(artist.name)}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-[10px] tracking-[0.25em] text-zinc-400 uppercase">Guest pass</p>
            <p className="truncate font-display text-sm font-semibold">{artist.name || 'Your name'}</p>
          </div>
        </div>
        {venueLogoSrc && (
          <img src={venueLogoSrc} crossOrigin="anonymous" alt="Venue logo" className="h-10 max-w-[104px] shrink-0 object-contain" />
        )}
      </header>

      <div className="px-5 pt-5 pb-4">
        <h3 className="font-display text-2xl leading-tight font-bold break-words uppercase">{event.title || 'Event'}</h3>
        {event.venue && <p className="mt-1 text-sm text-zinc-300">{event.venue}</p>}
        <dl className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <dt className="text-[10px] tracking-widest text-zinc-500 uppercase">Date</dt>
            <dd className="mt-0.5 text-sm text-white">{dateLabel || 'TBC'}</dd>
          </div>
          <div>
            <dt className="text-[10px] tracking-widest text-zinc-500 uppercase">Set time</dt>
            <dd className="mt-0.5 font-display text-sm font-semibold tabular-nums">{event.timeRange || 'TBC'}</dd>
          </div>
        </dl>
      </div>

      <div className="relative" aria-hidden="true">
        <div className="mx-5 border-t-2 border-dashed border-white/20" />
        <span className="absolute -top-3 -left-3 h-6 w-6 rounded-full bg-zinc-950" />
        <span className="absolute -top-3 -right-3 h-6 w-6 rounded-full bg-zinc-950" />
      </div>

      <div className="flex items-end justify-between gap-4 px-5 pt-4 pb-6">
        <div className="min-w-0 space-y-2.5">
          <div>
            <p className="text-[10px] tracking-widest text-zinc-500 uppercase">Guest</p>
            <p className="truncate font-display text-lg font-semibold">{guest.name || 'Guest'}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${tierTone}`}>{guest.tier}</span>
            {guest.plusOnes > 0 && (
              <span className="rounded-full border border-white/20 bg-white/5 px-2.5 py-0.5 text-[11px] text-zinc-200">+{guest.plusOnes}</span>
            )}
          </div>
          <p className="font-mono text-xs tracking-[0.3em] text-zinc-300">{guest.code}</p>
        </div>
        {qrSrc && <img src={qrSrc} alt={`Pass code ${guest.code}`} className="h-24 w-24 shrink-0 rounded-lg bg-white p-1.5" />}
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

export async function downloadPassPdf(canvas, filename) {
  const { jsPDF } = await import('jspdf')
  const width = canvas.width / PASS_EXPORT_SCALE
  const height = canvas.height / PASS_EXPORT_SCALE
  const doc = new jsPDF({ unit: 'px', format: [width, height], orientation: height > width ? 'portrait' : 'landscape' })
  doc.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, width, height)
  await saveBlob(doc.output('blob'), filename)
}
