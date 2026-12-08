import { useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { readLogoFile } from '../lib/invoices'
import { BUTTON_GHOST } from '../lib/classes'

// Calls onChange with a PNG data URL on success, or '' when the logo is removed.
// Success feedback is left to the parent so it can phrase the message.
export default function LogoDropzone({ value, onChange }) {
  const inputRef = useRef(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isReading, setIsReading] = useState(false)
  const { notify } = useToast()

  const handleFile = async (file) => {
    if (!file) return
    setIsReading(true)
    try {
      onChange(await readLogoFile(file))
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setIsReading(false)
    }
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setIsDragging(false)
    handleFile(event.dataTransfer.files?.[0])
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault()
        setIsDragging(true)
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`flex flex-col items-center gap-4 rounded-2xl border border-dashed p-6 text-center transition ${
        isDragging ? 'border-white/60 bg-white/[0.06]' : 'border-white/20 bg-white/[0.02]'
      }`}
    >
      {value ? (
        <img src={value} alt="Invoice logo preview" className="h-20 w-auto max-w-full object-contain" />
      ) : (
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
          <ImagePlus className="h-6 w-6 text-zinc-300" strokeWidth={1.5} aria-hidden="true" />
        </div>
      )}
      <p className="text-xs text-zinc-400">Drop a PNG, JPG or SVG here (max 2 MB)</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          disabled={isReading}
          onClick={() => inputRef.current?.click()}
          className={BUTTON_GHOST}
        >
          {value ? 'Replace logo' : 'Choose file'}
        </button>
        {value && (
          <button type="button" onClick={() => onChange('')} className={BUTTON_GHOST}>
            <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Remove
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/svg+xml"
        aria-label="Upload invoice logo"
        className="sr-only"
        onChange={(event) => {
          handleFile(event.target.files?.[0])
          event.target.value = ''
        }}
      />
    </div>
  )
}
