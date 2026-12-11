import { useRef, useState } from 'react'
import { Crop, ImagePlus, RefreshCw, Trash2 } from 'lucide-react'
import { UPLOAD_MAX_BYTES, readImageFile } from '../lib/brandAssets'
import ImageFramingModal from './ImageFramingModal'

const ACCEPT = 'image/png,image/jpeg,image/webp,image/svg+xml'

const DEFAULT_PREVIEW = 'h-20 w-20 rounded-xl bg-white/5 object-contain p-2'
const COMPACT_ACTION =
  'flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 text-zinc-200 transition hover:bg-white/[0.06]'

// `framing` is an optional preset from lib/framing (FRAME_PRESETS). When set, uploads open the framing modal
// before saving, and an Adjust button re-opens it. Without it, the original downscale-on-upload behaviour is used.
export default function ImageDropzone({ label, hint, value, onChange, options, framing, previewClassName = DEFAULT_PREVIEW, compact = false }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const [framingSource, setFramingSource] = useState(null) // { src, owned } where owned means an object URL to revoke

  const openFraming = (src, owned) => setFramingSource({ src, owned })

  const closeFraming = () => {
    if (framingSource?.owned) URL.revokeObjectURL(framingSource.src)
    setFramingSource(null)
  }

  const handleFile = async (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Choose an image file.')
      return
    }
    if (file.size > UPLOAD_MAX_BYTES) {
      setError('Image must be under 8 MB.')
      return
    }
    if (framing) {
      setError('')
      openFraming(URL.createObjectURL(file), true)
      return
    }
    try {
      onChange(await readImageFile(file, options))
      setError('')
    } catch (uploadError) {
      setError(uploadError.message || 'Could not read this image.')
    }
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setDragging(false)
    handleFile(event.dataTransfer.files?.[0])
  }

  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      accept={ACCEPT}
      className="hidden"
      aria-label={`Upload ${label}`}
      onChange={(event) => {
        handleFile(event.target.files?.[0])
        event.target.value = ''
      }}
    />
  )

  const framingModal = framing && framingSource && (
    <ImageFramingModal
      key={framingSource.src}
      source={framingSource.src}
      preset={framing}
      title={`Frame your ${label.toLowerCase()}`}
      onCancel={closeFraming}
      onApply={(dataUrl) => {
        onChange(dataUrl)
        setError('')
        closeFraming()
      }}
    />
  )

  if (compact) {
    return (
      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <p className="text-[11px] font-medium tracking-wide text-zinc-400 uppercase">{label}</p>
        {value ? (
          <>
            <img src={value} alt={`${label} preview`} className={previewClassName} />
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => inputRef.current?.click()} title="Replace" aria-label={`Replace ${label}`} className={COMPACT_ACTION}>
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
              {framing && (
                <button type="button" onClick={() => openFraming(value, false)} title="Adjust / Reposition" aria-label={`Adjust ${label}`} className={COMPACT_ACTION}>
                  <Crop className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
              <button type="button" onClick={() => onChange('')} title="Remove" aria-label={`Remove ${label}`} className={COMPACT_ACTION}>
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            title={hint}
            className={`flex min-h-[7rem] flex-1 flex-col items-center justify-center gap-1 rounded-lg border border-dashed p-2 text-center transition ${
              dragging ? 'border-white/40 bg-white/[0.06]' : 'border-white/15 bg-white/[0.02] hover:bg-white/[0.04]'
            }`}
          >
            <ImagePlus className="h-4 w-4 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />
            <span className="text-xs text-zinc-200">Upload</span>
            <span className="text-[10px] leading-tight text-zinc-500">{hint}</span>
          </button>
        )}
        {fileInput}
        {error && <p className="text-[11px] text-rose-300">{error}</p>}
        {framingModal}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs tracking-wide text-zinc-400 uppercase">{label}</p>
      {value ? (
        <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <img src={value} alt={`${label} preview`} className={previewClassName} />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-200 transition hover:bg-white/[0.06]"
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Replace
            </button>
            {framing && (
              <button
                type="button"
                onClick={() => openFraming(value, false)}
                className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-200 transition hover:bg-white/[0.06]"
              >
                <Crop className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Adjust / Reposition
              </button>
            )}
            <button
              type="button"
              onClick={() => onChange('')}
              className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-300 transition hover:bg-white/[0.06]"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed p-6 text-center transition ${
            dragging ? 'border-white/40 bg-white/[0.06]' : 'border-white/15 bg-white/[0.02] hover:bg-white/[0.04]'
          }`}
        >
          <ImagePlus className="h-5 w-5 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />
          <span className="text-sm text-zinc-200">Drop an image here or browse</span>
          <span className="text-xs text-zinc-500">{hint}</span>
        </button>
      )}
      {fileInput}
      {error && <p className="text-xs text-rose-300">{error}</p>}
      {framingModal}
    </div>
  )
}
