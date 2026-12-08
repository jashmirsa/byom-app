import { useEffect, useRef, useState } from 'react'
import { Crop, RotateCcw, X } from 'lucide-react'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../lib/classes'
import { MAX_ZOOM, MIN_ZOOM, clampOffset, clampValue, frameSize, renderFramedImage, scaledSize } from '../lib/framing'

const ZERO = { x: 0, y: 0 }

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

// Drag to pan, pinch or slider to zoom. The frame is the export area, so the saved image matches what is shown.
export default function ImageFramingModal({ source, preset, title, onCancel, onApply }) {
  const [frame] = useState(() => frameSize(preset, window.innerWidth))
  const [natural, setNatural] = useState(null)
  const [zoom, setZoom] = useState(MIN_ZOOM)
  const [offset, setOffset] = useState(ZERO)
  const [error, setError] = useState('')
  const imageRef = useRef(null)
  const pointers = useRef(new Map())
  const drag = useRef(null)
  const pinch = useRef(null)

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  const scaled = natural ? scaledSize(natural, frame, zoom) : null
  const pos = scaled ? clampOffset(offset, scaled, frame) : ZERO

  // Applies a zoom level and re-clamps the pan so the frame stays covered.
  const applyZoom = (nextZoom) => {
    const z = clampValue(nextZoom, MIN_ZOOM, MAX_ZOOM)
    setZoom(z)
    if (natural) setOffset((current) => clampOffset(current, scaledSize(natural, frame, z), frame))
  }

  const handlePointerDown = (event) => {
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    event.currentTarget.setPointerCapture(event.pointerId)
    const points = [...pointers.current.values()]
    if (points.length === 1) {
      drag.current = { x: event.clientX, y: event.clientY, offset: pos }
      pinch.current = null
    } else if (points.length === 2) {
      drag.current = null
      pinch.current = { distance: distance(points[0], points[1]), zoom }
    }
  }

  const handlePointerMove = (event) => {
    if (!pointers.current.has(event.pointerId)) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const points = [...pointers.current.values()]
    if (points.length >= 2 && pinch.current && pinch.current.distance > 0) {
      applyZoom(pinch.current.zoom * (distance(points[0], points[1]) / pinch.current.distance))
    } else if (drag.current && natural && scaled) {
      const next = {
        x: drag.current.offset.x + (event.clientX - drag.current.x),
        y: drag.current.offset.y + (event.clientY - drag.current.y),
      }
      setOffset(clampOffset(next, scaled, frame))
    }
  }

  const handlePointerEnd = (event) => {
    pointers.current.delete(event.pointerId)
    const remaining = [...pointers.current.values()]
    if (remaining.length < 2) pinch.current = null
    if (remaining.length === 1) {
      drag.current = { x: remaining[0].x, y: remaining[0].y, offset: pos }
    } else {
      drag.current = null
    }
  }

  const handleReset = () => {
    setZoom(MIN_ZOOM)
    setOffset(ZERO)
  }

  const handleApply = () => {
    try {
      const dataUrl = renderFramedImage(imageRef.current, {
        frame,
        zoom,
        offset: pos,
        outputWidth: preset.outputWidth,
        outputType: preset.outputType,
        quality: preset.quality,
      })
      onApply(dataUrl)
    } catch (exportError) {
      console.error('[framing] export failed:', exportError)
      setError('This image could not be exported. Upload it again from a local file.')
    }
  }

  const isCircle = preset.shape === 'circle'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="image-framing-title"
    >
      <div className="glass flex w-full max-w-lg flex-col gap-5 rounded-2xl border border-white/10 bg-zinc-950/85 p-5 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3">
          <h2 id="image-framing-title" className="font-display text-base font-semibold text-white">
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="rounded-lg border border-white/10 p-1.5 text-zinc-300 transition hover:bg-white/[0.06]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="flex justify-center py-2">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            className={`relative touch-none select-none overflow-hidden border border-white/30 bg-zinc-900 shadow-[0_0_0_9999px_rgba(9,9,11,0.72)] ${
              isCircle ? 'rounded-full' : 'rounded-xl'
            } ${natural ? 'cursor-grab active:cursor-grabbing' : ''}`}
            style={{ width: frame.w, height: frame.h }}
          >
            <img
              ref={imageRef}
              src={source}
              alt=""
              crossOrigin="anonymous"
              draggable={false}
              onLoad={(event) => setNatural({ w: event.currentTarget.naturalWidth, h: event.currentTarget.naturalHeight })}
              onError={() => setError('This image could not be loaded for framing.')}
              className="pointer-events-none absolute max-w-none"
              style={
                scaled
                  ? {
                      width: scaled.w,
                      height: scaled.h,
                      left: frame.w / 2 + pos.x - scaled.w / 2,
                      top: frame.h / 2 + pos.y - scaled.h / 2,
                    }
                  : { left: 0, top: 0, width: frame.w, height: frame.h, opacity: 0 }
              }
            />
          </div>
        </div>

        <p className="text-center text-xs text-zinc-400">
          {natural ? 'Drag to reposition. Pinch or use the slider to zoom.' : 'Loading image...'}
        </p>

        <div className="flex flex-col gap-2">
          <label htmlFor="image-framing-zoom" className="flex items-center justify-between text-xs text-zinc-300">
            <span className="uppercase tracking-wide">Zoom</span>
            <span className="font-display">{zoom.toFixed(2)}x</span>
          </label>
          <input
            id="image-framing-zoom"
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            disabled={!natural}
            onChange={(event) => applyZoom(Number(event.target.value))}
            className="w-full accent-white disabled:opacity-40"
          />
        </div>

        {error && <p className="text-xs text-rose-300">{error}</p>}

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button type="button" onClick={handleReset} disabled={!natural} className={BUTTON_GHOST}>
            <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Reset
          </button>
          <button type="button" onClick={onCancel} className={BUTTON_GHOST}>
            Cancel
          </button>
          <button type="button" onClick={handleApply} disabled={!natural || Boolean(error)} className={BUTTON_PRIMARY}>
            <Crop className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Apply / Save Crop
          </button>
        </div>
      </div>
    </div>
  )
}
