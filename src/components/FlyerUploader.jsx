import { useEffect, useRef, useState } from 'react'
import { ImagePlus, RefreshCw, Trash2 } from 'lucide-react'
import { BUTTON_GHOST } from '../lib/classes'
import { UPLOAD_MAX_BYTES } from '../lib/brandAssets'

const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp']

// value: { file: File | null, url: string }. A pending file is uploaded by the parent on submit.
export default function FlyerUploader({ value, onChange, disabled = false }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const [objectUrl, setObjectUrl] = useState('')

  useEffect(() => {
    if (!value.file) {
      setObjectUrl('')
      return undefined
    }
    const url = URL.createObjectURL(value.file)
    setObjectUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [value.file])

  const src = objectUrl || value.url

  const acceptFile = (file) => {
    if (!file) return
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError('Use a PNG, JPG or WebP image.')
      return
    }
    if (file.size > UPLOAD_MAX_BYTES) {
      setError('Flyer must be 8 MB or smaller.')
      return
    }
    setError('')
    onChange({ file, url: value.url })
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setDragging(false)
    if (disabled) return
    acceptFile(event.dataTransfer.files?.[0])
  }

  const handleRemove = () => {
    setError('')
    onChange({ file: null, url: '' })
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="flex flex-col gap-3">
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_TYPES.join(',')}
        className="sr-only"
        aria-label="Upload event flyer"
        disabled={disabled}
        onChange={(event) => acceptFile(event.target.files?.[0])}
      />

      {src ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <img src={src} alt="Event flyer preview" className="h-40 w-auto max-w-full rounded-xl border border-white/15 bg-black/30 object-contain" />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={disabled} onClick={() => inputRef.current?.click()} className={BUTTON_GHOST}>
              <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Replace
            </button>
            <button type="button" disabled={disabled} onClick={handleRemove} className={BUTTON_GHOST}>
              <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center transition disabled:cursor-not-allowed disabled:opacity-40 ${
            dragging ? 'border-white/60 bg-white/10' : 'border-white/25 bg-white/5 hover:bg-white/10'
          }`}
        >
          <ImagePlus className="h-6 w-6 text-zinc-300" strokeWidth={1.75} aria-hidden="true" />
          <span className="text-sm font-medium text-white">Drop a flyer here or click to upload</span>
          <span className="text-xs text-zinc-400">PNG, JPG or WebP, up to 8 MB</span>
        </button>
      )}

      {error && (
        <p role="alert" className="text-xs text-rose-300">
          {error}
        </p>
      )}
    </div>
  )
}
