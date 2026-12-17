import { Fragment, useEffect, useRef, useState } from 'react'
import { Save, RotateCcw, Upload } from 'lucide-react'
import {
  ACCENTS,
  THEMES,
  DEFAULT_PASS_DESIGN,
  LOGO_SCALE_MAX,
  PASS_W,
  POSTER_H,
  LOGO_SCALE_MIN,
  normalizePassDesign,
} from '../../../lib/ticketbro/passRender'
import { BTN_PRIMARY, BTN_SECONDARY, Field, INPUT, LABEL, PANEL, Toggle } from '../components/TicketBroUi'
import PassCanvas from './PassCanvas'

const LOGO_TONE_OPTIONS = [
  ['original', 'Original'],
  ['white', 'White'],
  ['black', 'Black'],
]

function LogoStyleRow({ label, scale, tone, onScale, onTone }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-white">{label}</span>
        <span className="font-mono text-[11px] tabular-nums text-[#8A8F98]">{scale.toFixed(2)}×</span>
      </div>
      <input
        type="range"
        min={LOGO_SCALE_MIN}
        max={LOGO_SCALE_MAX}
        step={0.05}
        value={scale}
        aria-label={`${label} size`}
        onChange={(event) => onScale(Number(event.target.value))}
        className="w-full accent-white"
      />
      <div className="inline-flex rounded-full border border-white/[0.08] bg-white/[0.03] p-0.5">
        {LOGO_TONE_OPTIONS.map(([key, text]) => (
          <button
            key={key}
            type="button"
            onClick={() => onTone(key)}
            className={`rounded-full px-3 py-1 text-[11px] transition ${
              tone === key ? 'bg-white text-black' : 'text-[#8A8F98] hover:text-white'
            }`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

function LogoStyling({ event, current, set }) {
  const rows = [
    { side: 'organizer', label: 'Organizer logo', url: event?.organizerLogoUrl, invert: event?.organizerLogoInvert, scaleDefault: event?.organizerLogoScale },
    { side: 'venue', label: 'Venue logo', url: event?.venueLogoUrl, invert: event?.venueLogoInvert, scaleDefault: event?.venueLogoScale },
  ].filter((row) => row.url)
  if (!rows.length) return null

  const resolved = (row) => ({
    scale: current[`${row.side}_logo_scale`] ?? (Number(row.scaleDefault) || 1),
    tone: current[`${row.side}_logo_tone`] ?? (row.invert ? 'white' : 'original'),
  })

  const reset = () =>
    set({ organizer_logo_scale: 1, venue_logo_scale: 1, organizer_logo_tone: null, venue_logo_tone: null })

  return (
    <div className="space-y-4 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
      <div className="flex items-center justify-between">
        <span className={LABEL}>Logo styling</span>
        <button type="button" onClick={reset} className={BTN_SECONDARY}>
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </button>
      </div>
      {rows.map((row) => {
        const { scale, tone } = resolved(row)
        return (
          <LogoStyleRow
            key={row.side}
            label={row.label}
            scale={scale}
            tone={tone}
            onScale={(value) => set({ [`${row.side}_logo_scale`]: value })}
            onTone={(value) => set({ [`${row.side}_logo_tone`]: value })}
          />
        )
      })}
    </div>
  )
}

const ALIGN_OPTIONS = [
  ['left', 'Left'],
  ['center', 'Center'],
]

const clampPercent = (value) => Math.min(100, Math.max(0, value))

// Drag the poster to change its crop. Sits over the baked poster inside the preview.
function CoverDragLayer({ src, x, y, onMove }) {
  const [aspect, setAspect] = useState(null)
  const [hover, setHover] = useState(false)
  const [dragging, setDragging] = useState(false)
  const drag = useRef(null)
  const boxAspect = PASS_W / POSTER_H

  useEffect(() => {
    if (!src) return undefined
    let alive = true
    const img = new Image()
    img.onload = () => {
      if (alive && img.naturalHeight) setAspect(img.naturalWidth / img.naturalHeight)
    }
    img.src = src
    return () => {
      alive = false
    }
  }, [src])

  const canPanX = aspect != null && aspect > boxAspect
  const canPanY = aspect != null && aspect < boxAspect
  const canPan = canPanX || canPanY

  const endDrag = (event) => {
    drag.current = null
    setDragging(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const onPointerDown = (event) => {
    if (!canPan) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      clientX: event.clientX,
      clientY: event.clientY,
      x,
      y,
      width: event.currentTarget.getBoundingClientRect().width,
    }
    setDragging(true)
  }

  const onPointerMove = (event) => {
    const start = drag.current
    if (!start || !start.width) return
    const boxW = start.width
    const boxH = boxW / boxAspect
    const patch = {}
    if (canPanX) {
      const overflow = boxH * aspect - boxW
      patch.cover_position_x = clampPercent(start.x - ((event.clientX - start.clientX) / overflow) * 100)
    }
    if (canPanY) {
      const overflow = boxW / aspect - boxH
      patch.cover_position_y = clampPercent(start.y - ((event.clientY - start.clientY) / overflow) * 100)
    }
    onMove(patch)
  }

  return (
    <div
      className="absolute left-0 top-0 cursor-grab touch-none select-none active:cursor-grabbing"
      style={{ width: '100cqw', height: `${(POSTER_H / PASS_W) * 100}cqw` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
      {hover && canPan && !dragging ? (
        <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-white/25 bg-black/35 px-2.5 py-1 text-[10px] font-medium text-white backdrop-blur-md">
          Drag to reposition
        </span>
      ) : null}
    </div>
  )
}

function TextAlignRow({ value, onChange }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
      <div className="min-w-0 flex-1">
        <span className="block text-xs font-medium text-white">Text alignment</span>
        <span className="mt-0.5 block text-[11px] text-[#8A8F98]">Applies to the title, date, venue, guest name and door note.</span>
      </div>
      <div className="inline-flex rounded-full border border-white/[0.08] bg-white/[0.03] p-0.5">
        {ALIGN_OPTIONS.map(([key, text]) => (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            className={`rounded-full px-3 py-1 text-[11px] transition ${value === key ? 'bg-white text-black' : 'text-[#8A8F98] hover:text-white'}`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

const TOGGLES = [
  { key: 'showPoster', label: 'Pass cover image', description: 'Header image across the top of the pass.' },
  { key: 'showLogos', label: 'Logos', description: 'Organizer and venue logos displayed cleanly on the pass.' },
  { key: 'showVenue', label: 'Date and venue', description: 'Start time, venue name and address.' },
  { key: 'showGuestName', label: 'Guest name', description: 'Holder name on the pass.' },
  { key: 'showPassNumber', label: 'Pass number', description: 'Shows pass 01 / 10 style numbering.' },
]

export default function PassDesigner({ event, design, onChange, onSave, onRevert, saving, dirty, previewLayout, error, coverBusy, onUploadCover }) {
  const current = normalizePassDesign(design)
  const set = (patch) => onChange({ ...current, ...patch })
  const isRepositioned = current.cover_position_x !== 50 || current.cover_position_y !== 50
  const fileRef = useRef(null)
  const hasCustomCover = Boolean(current.custom_cover_url)

  return (
    <section className={`${PANEL} p-5 sm:p-6`}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">Pass designer</h2>
          <p className="mt-1 text-xs text-[#8A8F98]">Changes apply to the preview immediately and to new issuances.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onRevert} disabled={!dirty || saving} className={`${BTN_SECONDARY} disabled:opacity-40`}>
            <RotateCcw className="h-3.5 w-3.5" /> Revert
          </button>
          <button type="button" onClick={onSave} disabled={!dirty || saving} className={`${BTN_PRIMARY} disabled:opacity-40`}>
            <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save as Event Default'}
          </button>
        </div>
      </div>

      {error ? <p className="mb-4 text-xs text-rose-300">{error}</p> : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,300px)] xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <div>
            <span className={LABEL}>Theme</span>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {Object.entries(THEMES).map(([key, theme]) => {
                const active = current.theme === key
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => set({ theme: key })}
                    className={`rounded-xl border p-3 text-left transition ${
                      active ? 'border-white/40 bg-white/[0.08]' : 'border-white/[0.08] bg-white/[0.02] hover:border-white/[0.2]'
                    }`}
                  >
                    <span
                      className="mb-2 block h-8 w-full rounded-md border border-white/10"
                      style={{ background: `linear-gradient(${theme.bg[0]}, ${theme.bg[1]})` }}
                    />
                    <span className="block text-xs font-medium text-white">{theme.label}</span>
                    <span className="mt-0.5 block text-[11px] text-[#8A8F98]">{theme.description}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <span className={LABEL}>Accent</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {Object.entries(ACCENTS).map(([key, accent]) => {
                const active = current.accent === key
                return (
                  <button
                    key={key}
                    type="button"
                    title={accent.label}
                    aria-label={accent.label}
                    onClick={() => set({ accent: key })}
                    className={`h-8 w-8 rounded-full border-2 transition ${active ? 'border-white scale-110' : 'border-white/10 hover:border-white/40'}`}
                    style={{ background: accent.hex }}
                  />
                )
              })}
            </div>
            <p className="mt-2 text-[11px] text-[#8A8F98]">{ACCENTS[current.accent].label}</p>
          </div>

          <div className="space-y-3">
            {TOGGLES.map((item) => (
              <Fragment key={item.key}>
                <Toggle
                  label={item.label}
                  description={item.description}
                  checked={current[item.key]}
                  onChange={(value) => set({ [item.key]: value })}
                />
                {item.key === 'showLogos' && current.showLogos ? <LogoStyling event={event} current={current} set={set} /> : null}
              </Fragment>
            ))}
          </div>

          {current.showPoster ? (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
              <div className="min-w-0 flex-1">
                <span className="block text-xs font-medium text-white">{hasCustomCover ? 'Custom cover' : 'Event poster'}</span>
                <span className="mt-0.5 block text-[11px] text-[#8A8F98]">
                  {hasCustomCover ? 'Uploaded for this event’s passes.' : 'Uses the event poster until you upload a cover.'}
                </span>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  if (file) onUploadCover?.(file)
                }}
              />
              {hasCustomCover ? (
                <button type="button" onClick={() => set({ custom_cover_url: '' })} disabled={coverBusy} className={`${BTN_SECONDARY} disabled:opacity-40`}>
                  Reset to event poster
                </button>
              ) : null}
              {isRepositioned ? (
                <button type="button" onClick={() => set({ cover_position_x: 50, cover_position_y: 50 })} className={BTN_SECONDARY}>
                  Reset position
                </button>
              ) : null}
              <button type="button" onClick={() => fileRef.current?.click()} disabled={coverBusy} className={`${BTN_SECONDARY} disabled:opacity-40`}>
                <Upload className="h-3.5 w-3.5" /> {coverBusy ? 'Uploading...' : hasCustomCover ? 'Replace' : 'Upload custom cover'}
              </button>
            </div>
          ) : null}

          <TextAlignRow value={current.text_align} onChange={(text_align) => set({ text_align })} />

          <Field label="Door note" hint={`${current.doorNote.length}/80`}>
            <input
              className={INPUT}
              maxLength={80}
              value={current.doorNote}
              placeholder={DEFAULT_PASS_DESIGN.doorNote}
              onChange={(event) => set({ doorNote: event.target.value })}
            />
          </Field>
        </div>

        <div className="lg:sticky lg:top-6 lg:self-start">
          <span className={LABEL}>Live preview</span>
          <div className="mt-2">
            <PassCanvas layout={previewLayout}>
              {current.showPoster && (current.custom_cover_url || event?.posterUrl) ? (
                <CoverDragLayer
                  src={current.custom_cover_url || event?.posterUrl}
                  x={current.cover_position_x}
                  y={current.cover_position_y}
                  onMove={(patch) => set(patch)}
                />
              ) : null}
            </PassCanvas>
          </div>
          {current.showVenue && !event?.startsAt ? (
            <p className="mt-3 text-[11px] text-[#8A8F98]">Date & time not set — add in Overview</p>
          ) : null}
        </div>
      </div>
    </section>
  )
}
