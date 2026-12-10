import { useRef, useState } from 'react'
import { Download, ImageDown, Loader2, Move, Pencil, RotateCcw } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import ImageDropzone from '../../components/ImageDropzone'
import SaveChangesButton from '../../components/SaveChangesButton'
import { useAccount } from '../../context/AccountContext'
import { useAdmin } from '../../context/AdminContext'
import { useAuth } from '../../context/AuthContext'
import { useBooking } from '../../context/BookingContext'
import { useMedia } from '../../context/MediaContext'
import { useToast } from '../../context/ToastContext'
import { useSaveAction } from '../../hooks/useSaveAction'
import { downloadGigGuidePdf, gigGuideFileName } from '../../lib/gigGuidePdf'
import { exportCardAsImage } from '../../lib/exportCardAsImage'
import { uploadIfDataUrl } from '../../lib/sync'
import { VERIFIED_BADGE_SRC } from '../../lib/verifiedBadge'
import { hasGigPassed, sortGigs, formatGigDate } from '../../lib/bookings'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../../lib/classes'
import { addDays, parseIsoDate, startOfToday, toIsoDate } from '../../lib/format'
import { withExportClone } from '../../lib/fileDelivery'
import { composeCoverLayer, exportPixelRatio, toDataUrl } from '../../lib/exportAssets'

// Fixed export width in px, so downloads match on every device regardless of the preview's responsive width.
const EXPORT_WIDTH = 560

const MODES = [
  { id: 'range', label: 'Date range' },
  { id: 'pick', label: 'Pick gigs' },
]

const DEFAULT_FRAME = { photoPosX: 50, photoPosY: 20, photoZoom: 1 }
const BYOM_LOGO_SRC = '/assets/BYOM%20LOGO.png'

const PHOTO_OPTIONS = { maxDimension: 1400, outputType: 'image/jpeg', quality: 0.85 }
const DEFAULT_PHOTO_OPACITY = 45

// Card colours are inline hex and rgba so html2canvas can rasterise the card for export.
const INK = '#09090B'
const TEXT = '#FFFFFF'
const SOFT = '#D4D4D8'
const MUTED = '#A1A1AA'
const RULE = 'rgba(255,255,255,0.12)'

function gigLabels(gig) {
  return {
    primary: gig.eventName || gig.venue,
    secondary: gig.eventName ? `${gig.venue} • ${gig.city}` : gig.city,
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function shortDate(isoDate) {
  return formatGigDate(isoDate, { weekday: 'short', day: '2-digit', month: 'short' })
}

function gigDateParts(isoDate) {
  return {
    dayMonth: formatGigDate(isoDate, { day: '2-digit', month: 'short' }),
    weekday: formatGigDate(isoDate, { weekday: 'short' }),
  }
}

// Mirrors the preview overlay: a left-to-right fade stacked over a bottom-to-top fade.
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

// Bakes the artist photo (pan, zoom, opacity) and the overlay into one bitmap on the detached export clone.
// html2canvas ignores object-fit and mobile capture drops transformed layers, so the export shows this bitmap.
// If the photo cannot be read cross-origin, the clone keeps its CSS layers, so the export never fails.
async function prepareGuideClone(clone, style) {
  const photo = clone.querySelector(':scope > img[aria-hidden="true"]')
  const overlay = clone.querySelector(':scope > div[aria-hidden="true"]')
  if (!photo || !overlay) return
  const width = clone.offsetWidth
  const height = clone.offsetHeight
  try {
    photo.src = await composeCoverLayer({
      src: await toDataUrl(style.artistPhoto),
      width,
      height,
      pixelRatio: exportPixelRatio(width, height, 3),
      positionX: style.photoPosX,
      positionY: style.photoPosY,
      zoom: style.photoZoom,
      opacity: style.photoOpacity / 100,
      background: INK,
      drawOverlay: drawGuideOverlay,
    })
    photo.style.cssText = `position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none`
    overlay.remove()
  } catch (error) {
    console.warn('Gig guide photo could not be baked; using live layers.', error)
  }
}

function defaultTitle(startIso) {
  const month = parseIsoDate(startIso).toLocaleDateString('en-ZA', { month: 'long' })
  return `${month} GIG GUIDE`.toUpperCase()
}

export default function GigGuide() {
  const { gigs } = useBooking()
  const { brandKit, isVerified } = useAccount()
  const { pressMedia, gigGuide, updateGigGuide, saveMedia, mediaDirty } = useMedia()
  const { currentUser } = useAuth()
  const userId = currentUser?.id ?? null
  const { settings } = useAdmin()
  const { notify } = useToast()
  const pdfEnabled = settings.toggles.pdfExports
  const today = startOfToday()
  const todayIso = toIsoDate(today)

  // The Gig Guide style is saved with the user's media rows. Defaults fill in any unset fields.
  const style = {
    artistPhoto: '',
    photoOpacity: DEFAULT_PHOTO_OPACITY,
    ...DEFAULT_FRAME,
    showWatermark: true,
    ...gigGuide,
  }
  const styleRef = useRef(style)
  styleRef.current = style
  const cardRef = useRef(null)
  const dragRef = useRef(null)
  const [mode, setMode] = useState('range')
  const [rangeStart, setRangeStart] = useState(todayIso)
  const [rangeEnd, setRangeEnd] = useState(toIsoDate(addDays(today, 30)))
  const [excludedIds, setExcludedIds] = useState([])
  const [customTitle, setCustomTitle] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [isDone, setIsDone] = useState(false)

  const guideSave = useSaveAction(saveMedia, mediaDirty)
  const saveButton = <SaveChangesButton status={guideSave.status} dirty={mediaDirty} onClick={guideSave.run} />

  const updateStyle = (patch) => {
    updateGigGuide({ ...styleRef.current, ...patch })
    // Uploaded photos are stored in the byom-media bucket under the user's folder; the saved style keeps the URL.
    if (patch.artistPhoto?.startsWith('data:') && userId) {
      uploadIfDataUrl(patch.artistPhoto, `${userId}/gig-guide/artist.jpg`, PHOTO_OPTIONS).then((url) => {
        if (url && styleRef.current.artistPhoto === patch.artistPhoto) {
          updateGigGuide({ ...styleRef.current, artistPhoto: url })
        }
      })
    }
  }
  const startDrag = (event) => {
    if (!style.artistPhoto) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      x: event.clientX,
      y: event.clientY,
      posX: style.photoPosX,
      posY: style.photoPosY,
      width: event.currentTarget.offsetWidth,
      height: event.currentTarget.offsetHeight,
    }
  }

  const moveDrag = (event) => {
    const drag = dragRef.current
    if (!drag) return
    updateStyle({
      photoPosX: clamp(drag.posX - ((event.clientX - drag.x) / drag.width) * 100, 0, 100),
      photoPosY: clamp(drag.posY - ((event.clientY - drag.y) / drag.height) * 100, 0, 100),
    })
  }

  const endDrag = () => {
    dragRef.current = null
  }

  const resetFrame = () => updateStyle(DEFAULT_FRAME)

  const title = customTitle.trim() || defaultTitle(rangeStart)
  const sortedGigs = sortGigs(gigs)
  const candidates =
    mode === 'range' ? sortedGigs.filter((gig) => gig.date >= rangeStart && gig.date <= rangeEnd) : sortedGigs
  const included = candidates.filter((gig) => !excludedIds.includes(gig.id))

  const toggleGig = (id) => {
    setExcludedIds((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]))
  }

  const exportGuide = async (format) => {
    setIsGenerating(true)
    try {
      if (format === 'pdf') {
        await withExportClone(cardRef.current, EXPORT_WIDTH, async (clone) => {
          await prepareGuideClone(clone, style)
          return downloadGigGuidePdf(clone, title)
        })
        setIsDone(true)
        notify('Gig guide PDF downloaded')
      } else {
        await withExportClone(cardRef.current, EXPORT_WIDTH, async (clone) => {
          await prepareGuideClone(clone, style)
          return exportCardAsImage(clone, gigGuideFileName(title, 'png'))
        })
        notify('Gig guide PNG downloaded')
      }
    } catch {
      notify('Could not export the gig guide. Please try again.', 'error')
    } finally {
      setIsGenerating(false)
    }
  }

  if (isDone) {
    return (
      <>
        <PageHeader eyebrow="Booking Planner" title="Gig Guide ready" />
        <div className="flex flex-col items-center gap-6 rounded-2xl border border-white/15 bg-white/5 p-10 text-center">
          <h3 className="font-display text-xl font-bold text-white uppercase">Thank you</h3>
          <p className="max-w-md text-sm text-zinc-300">
            Your {title} has been saved to your downloads. Share it on your socials or send it to your promoters.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => setIsDone(false)} className={BUTTON_GHOST}>
              <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Edit guide
            </button>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        eyebrow="Booking Planner · DJ"
        title="Generate Gig Guide"
        description="Choose which upcoming gigs go into the guide, give it a title, then export a themed PDF."
        actions={saveButton}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-zinc-400 uppercase">Selection mode</p>
            <div className="flex gap-2" role="group" aria-label="Selection mode">
              {MODES.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={mode === option.id}
                  onClick={() => setMode(option.id)}
                  className={`rounded-full border px-4 py-1.5 text-xs font-medium transition ${
                    mode === option.id
                      ? 'border-white bg-white text-zinc-950'
                      : 'border-white/20 bg-white/10 text-zinc-200 hover:bg-white/20'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {mode === 'range' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-2">
                <span className="text-[11px] font-semibold tracking-[0.14em] text-zinc-400 uppercase">From</span>
                <input type="date" value={rangeStart} onChange={(e) => setRangeStart(e.target.value)} className={FIELD_INPUT} />
              </label>
              <label className="flex flex-col gap-2">
                <span className="text-[11px] font-semibold tracking-[0.14em] text-zinc-400 uppercase">To</span>
                <input type="date" value={rangeEnd} onChange={(e) => setRangeEnd(e.target.value)} className={FIELD_INPUT} />
              </label>
            </div>
          )}

          <label className="flex flex-col gap-2">
            <span className="text-[11px] font-semibold tracking-[0.14em] text-zinc-400 uppercase">Guide title</span>
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder={defaultTitle(rangeStart)}
              className={FIELD_INPUT}
            />
          </label>
          {!brandKit.logo && (
            <p className="text-xs text-zinc-400">Upload your logo in Brand Kit Upload to display it here.</p>
          )}

          <div className="flex flex-col gap-3">
            <ImageDropzone
              label="Artist photo"
              hint="Portrait or wide shot, up to 8 MB"
              value={style.artistPhoto}
              onChange={(artistPhoto) => updateStyle({ artistPhoto })}
              options={PHOTO_OPTIONS}
              previewClassName="h-40 w-full rounded-xl bg-white/5 object-cover"
            />
            {pressMedia.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-[11px] font-semibold tracking-[0.14em] text-zinc-400 uppercase">Quick pick from Press Media</p>
                <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Press media photos">
                  {pressMedia.slice(0, 12).map((photo) => {
                    const selected = style.artistPhoto === photo.dataUrl
                    return (
                      <li key={photo.id} className="shrink-0">
                        <button
                          type="button"
                          aria-label={`Use ${photo.name}`}
                          aria-pressed={selected}
                          onClick={() => updateStyle({ artistPhoto: photo.dataUrl })}
                          className={`h-14 w-14 overflow-hidden rounded-lg border transition ${
                            selected ? 'border-white' : 'border-white/15 hover:border-white/40'
                          }`}
                        >
                          <img src={photo.dataUrl} alt="" className="h-full w-full object-cover" />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
            <label className="flex flex-col gap-2">
              <span className="flex justify-between text-[11px] font-semibold tracking-[0.14em] text-zinc-400 uppercase">
                <span>Photo opacity / fade</span>
                <span>{style.photoOpacity}%</span>
              </span>
              <input
                type="range"
                min="10"
                max="100"
                step="5"
                value={style.photoOpacity}
                onChange={(e) => updateStyle({ photoOpacity: Number(e.target.value) })}
                className="accent-white"
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-white/15 bg-white/5 px-4 py-3">
            <span className="text-sm text-zinc-200">Show B.Y.O.M Watermark</span>
            <button
              type="button"
              role="switch"
              aria-checked={style.showWatermark}
              aria-label="Show B.Y.O.M Watermark"
              onClick={() => updateStyle({ showWatermark: !style.showWatermark })}
              className={`relative h-6 w-11 shrink-0 rounded-full border transition ${
                style.showWatermark ? 'border-white bg-white' : 'border-white/20 bg-white/10'
              }`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full transition-all ${
                  style.showWatermark ? 'left-[22px] bg-zinc-950' : 'left-0.5 bg-zinc-300'
                }`}
              />
            </button>
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-zinc-400 uppercase">
              Gigs to include ({included.length} of {candidates.length})
            </p>
            {candidates.length === 0 ? (
              <p className="rounded-xl border border-white/15 bg-white/5 p-4 text-sm text-zinc-300">
                No upcoming gigs in this selection.
              </p>
            ) : (
              <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto pr-1">
                {candidates.map((gig) => {
                  const checked = !excludedIds.includes(gig.id)
                  const passed = hasGigPassed(gig)
                  return (
                    <li key={gig.id}>
                      <label
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border border-white/15 bg-white/5 px-4 py-3 transition hover:bg-white/10 ${passed ? 'opacity-70' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleGig(gig.id)}
                          className="h-4 w-4 accent-white"
                        />
                        <span className="min-w-0 flex-1">
                          <span
                            className={`block break-words text-sm font-bold text-white uppercase ${passed ? 'line-through' : ''}`}
                          >
                            {gigLabels(gig).primary}
                          </span>
                          <span className="block text-xs text-zinc-400">{gigLabels(gig).secondary}</span>
                        </span>
                        <span className="shrink-0 text-xs text-zinc-300">{shortDate(gig.date)}</span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => exportGuide('pdf')}
              disabled={isGenerating || included.length === 0 || !pdfEnabled}
              className={`${BUTTON_PRIMARY} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                  Generating...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  Generate PDF
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => exportGuide('png')}
              disabled={isGenerating || included.length === 0 || !pdfEnabled}
              className={`${BUTTON_GHOST} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                  Rendering...
                </>
              ) : (
                <>
                  <ImageDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  Download PNG
                </>
              )}
            </button>
          </div>
          {!pdfEnabled && <p className="text-xs text-amber-200">PDF exports are paused by Pianoland.</p>}
        </section>

        <section aria-label="Gig guide preview" className="flex flex-col gap-3">
          <p className="text-[11px] font-semibold tracking-[0.14em] text-zinc-400 uppercase">Preview</p>
          <div
            ref={cardRef}
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className={`relative overflow-hidden p-8 ${style.artistPhoto ? 'cursor-grab touch-none select-none active:cursor-grabbing' : ''}`}
            style={{ backgroundColor: INK, border: '1px solid rgba(255,255,255,0.2)', borderRadius: 24 }}
          >
            {style.artistPhoto && (
              <>
                <img
                  src={style.artistPhoto}
                  alt=""
                  aria-hidden="true"
                  crossOrigin="anonymous"
                  draggable={false}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                  style={{
                    zIndex: 0,
                    objectPosition: `${style.photoPosX}% ${style.photoPosY}%`,
                    opacity: style.photoOpacity / 100,
                    transform: `scale(${style.photoZoom})`,
                    transformOrigin: 'center center',
                  }}
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  aria-hidden="true"
                  style={{
                    zIndex: 1,
                    background: `linear-gradient(90deg, ${INK} 0%, rgba(9,11,16,0.9) 35%, rgba(9,11,16,0.3) 80%, rgba(9,11,16,0.15) 100%), linear-gradient(0deg, ${INK} 0%, rgba(9,11,16,0) 45%)`,
                  }}
                />
              </>
            )}
            <div className="pointer-events-none relative flex flex-col gap-6" style={{ zIndex: 2 }}>
              {brandKit.logo ? (
                <div className="flex flex-col gap-2 self-start bg-transparent">
                  <img
                    src={brandKit.logo}
                    alt={brandKit.displayName || 'Brand logo'}
                    className="block h-11 w-auto max-w-[190px] bg-transparent object-contain sm:h-12"
                  />
                  {brandKit.displayName && (
                    <p className="flex items-center gap-2 text-xs font-semibold tracking-widest uppercase" style={{ color: SOFT }}>
                      {brandKit.displayName}
                      {isVerified && <img src={VERIFIED_BADGE_SRC} alt="Verified" className="h-3.5 w-3.5" />}
                    </p>
                  )}
                </div>
              ) : (
                <p className="flex items-center gap-2 font-display text-lg font-bold uppercase" style={{ color: TEXT }}>
                  {brandKit.displayName}
                  {isVerified && <img src={VERIFIED_BADGE_SRC} alt="Verified" className="h-4 w-4" />}
                </p>
              )}
              <h3 className="font-display text-3xl leading-tight font-bold uppercase" style={{ color: TEXT }}>{title}</h3>
              <ul className="flex flex-col">
                {included.map((gig) => {
                  const labels = gigLabels(gig)
                  const date = gigDateParts(gig.date)
                  return (
                    <li
                      key={gig.id}
                      className={`flex items-center gap-4 py-3 ${hasGigPassed(gig) ? 'line-through opacity-70' : ''}`}
                      style={{ borderTop: `1px solid ${RULE}` }}
                    >
                      <div className="flex w-24 shrink-0 flex-col font-['Unbounded']">
                        <span className="text-base leading-none font-bold uppercase" style={{ color: TEXT }}>{date.dayMonth}</span>
                        <span className="mt-1 text-[10px] font-semibold tracking-[0.2em] uppercase" style={{ color: SOFT }}>{date.weekday}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-['Unbounded'] text-base font-bold uppercase" style={{ color: TEXT }}>{labels.primary}</p>
                        <p className="text-xs" style={{ color: MUTED }}>{labels.secondary}</p>
                      </div>
                    </li>
                  )
                })}
              </ul>
              {included.length === 0 && <p className="text-sm" style={{ color: MUTED }}>No gigs selected yet.</p>}
              {style.showWatermark && (
                <div className="flex justify-end">
                  <img src={BYOM_LOGO_SRC} alt="" className="h-5 w-auto object-contain opacity-35" />
                </div>
              )}
            </div>
          </div>

          {style.artistPhoto && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/15 bg-white/5 px-4 py-3">
              <p className="flex items-center gap-2 text-xs text-zinc-300">
                <Move className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Drag image on card to reposition
              </p>
              <label className="flex items-center gap-2 text-xs text-zinc-300">
                Zoom
                <input
                  type="range"
                  min="100"
                  max="150"
                  step="5"
                  value={Math.round(style.photoZoom * 100)}
                  onChange={(e) => updateStyle({ photoZoom: Number(e.target.value) / 100 })}
                  className="w-28 accent-white"
                />
                <span className="w-10 text-right">{Math.round(style.photoZoom * 100)}%</span>
              </label>
              <button type="button" onClick={resetFrame} className={`${BUTTON_GHOST} ml-auto`}>
                <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Reset
              </button>
            </div>
          )}
        </section>
      </div>

      <div className="mt-6 flex justify-end">{saveButton}</div>
    </>
  )
}
