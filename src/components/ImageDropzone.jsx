import { useRef, useState } from 'react'
import { ImagePlus, RefreshCw, Trash2 } from 'lucide-react'
import { UPLOAD_MAX_BYTES, readImageFile } from '../lib/brandAssets'

const ACCEPT = 'image/png,image/jpeg,image/webp,image/svg+xml'

const DEFAULT_PREVIEW = 'h-20 w-20 rounded-xl bg-white/5 object-contain p-2'

export default function ImageDropzone({ label, hint, value, onChange, options, previewClassName = DEFAULT_PREVIEW }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')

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
      {error && <p className="text-xs text-rose-300">{error}</p>}
    </div>
  )
}
