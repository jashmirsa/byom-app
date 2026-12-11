import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, Upload, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import ImageDropzone from '../ImageDropzone'
import { useAccount } from '../../context/AccountContext'
import { useMedia } from '../../context/MediaContext'
import { useToast } from '../../context/ToastContext'
import { FRAME_PRESETS } from '../../lib/framing'
import { BUTTON_GHOST } from '../../lib/classes'
import { PHOTO_ACCEPT_TYPES, PHOTO_CATEGORIES, PHOTO_MAX_BYTES, readPressPhoto } from '../../lib/media'

const LOGO_OPTIONS = { maxDimension: 480, outputType: 'image/png' }
const COMPACT_BUTTON =
  'inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-zinc-200 transition hover:bg-white/[0.06]'

// Section 2: profile photo, cover, logo and the press photo library used by the EPK.
// Images save as soon as they upload, the same as before, so the card and sidebar never show stale art.
export default function VisualsSection() {
  const { brandKit, updateBrandKit } = useAccount()
  const { pressMedia, pressKit, togglePressKitPhoto, movePressKitPhoto, addPressPhotos } = useMedia()
  const { notify } = useToast()
  const [isUploading, setIsUploading] = useState(false)
  const [showManager, setShowManager] = useState(false)

  const selectedIds = pressKit.selectedImageIds
  const selectedPhotos = selectedIds.map((id) => pressMedia.find((photo) => photo.id === id)).filter(Boolean)

  const saveImage = async (patch, message) => {
    const result = await updateBrandKit(patch)
    if (!result.ok) {
      notify(result.error || 'The image could not be saved.', 'error')
      return
    }
    notify(message)
  }

  // Uploads go straight into the shared library and the kit, so Upload Press Media stays in sync.
  const handleUpload = async (event) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    const accepted = files.filter((file) => PHOTO_ACCEPT_TYPES.includes(file.type) && file.size <= PHOTO_MAX_BYTES)
    if (accepted.length === 0) {
      notify('Upload JPG, PNG or WEBP images under 15 MB.', 'error')
      return
    }
    setIsUploading(true)
    try {
      const photos = []
      for (const file of accepted) {
        const image = await readPressPhoto(file)
        photos.push({ name: file.name, category: PHOTO_CATEGORIES[0], ...image })
      }
      addPressPhotos(photos, { selectForKit: true })
      notify(`${photos.length} photo${photos.length === 1 ? '' : 's'} added to your press kit`)
    } catch {
      notify('One of those images could not be read.', 'error')
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <section id="builder-visuals" className="glass scroll-mt-28 flex flex-col gap-4 rounded-2xl p-5">
      <div>
        <h2 className="text-sm font-semibold text-white">1. Visuals & Brand Assets</h2>
        <p className="mt-1 text-xs text-zinc-500">Uploads save automatically across your card and EPK.</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <ImageDropzone
          compact
          label="Profile picture"
          hint="Square, 1:1"
          value={brandKit.profilePicture}
          onChange={(profilePicture) =>
            saveImage({ profilePicture }, profilePicture ? 'Profile picture updated' : 'Profile picture removed')
          }
          framing={FRAME_PRESETS.avatar}
          previewClassName="mx-auto h-16 w-16 rounded-full bg-white/5 object-cover"
        />
        <ImageDropzone
          compact
          label="Cover photo"
          hint="Wide landscape"
          value={brandKit.coverPhoto}
          onChange={(coverPhoto) => saveImage({ coverPhoto }, coverPhoto ? 'Cover photo updated' : 'Cover photo removed')}
          framing={FRAME_PRESETS.cover}
          previewClassName="h-16 w-full rounded-lg bg-white/5 object-cover"
        />
        <ImageDropzone
          compact
          label="Official logo"
          hint="PNG, JPEG, WebP or SVG"
          value={brandKit.logo}
          onChange={(logo) => saveImage({ logo }, logo ? 'Logo updated' : 'Logo removed')}
          options={LOGO_OPTIONS}
          previewClassName="h-16 w-full rounded-lg bg-white/5 object-contain p-2"
        />
      </div>

      <div className="flex flex-col gap-3 border-t border-white/10 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex -space-x-2">
              {selectedPhotos.slice(0, 5).map((photo) => (
                <img key={photo.id} src={photo.dataUrl} alt="" className="h-8 w-8 rounded-md border border-white/20 object-cover object-top" />
              ))}
            </div>
            <span className="text-xs text-zinc-400">Press photos: {selectedIds.length} selected</span>
          </div>
          <div className="flex items-center gap-2">
            <label className={`${COMPACT_BUTTON} cursor-pointer ${isUploading ? 'pointer-events-none opacity-60' : ''}`}>
              <Upload className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {isUploading ? 'Uploading...' : 'Upload'}
              <input
                type="file"
                accept={PHOTO_ACCEPT_TYPES.join(',')}
                multiple
                onChange={handleUpload}
                className="sr-only"
                disabled={isUploading}
              />
            </label>
            <button type="button" onClick={() => setShowManager((open) => !open)} aria-expanded={showManager} className={COMPACT_BUTTON}>
              {showManager ? 'Hide' : 'Manage'}
            </button>
          </div>
        </div>

        {showManager && selectedPhotos.length > 0 && (
          <ol className="flex flex-col gap-2" aria-label="Photo order in press kit">
            {selectedPhotos.map((photo, index) => (
              <li key={photo.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-2">
                <img src={photo.dataUrl} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover object-top" />
                <span className="min-w-0 flex-1 truncate text-sm text-white">
                  {index + 1}. {photo.name}
                </span>
                <button
                  type="button"
                  onClick={() => movePressKitPhoto(photo.id, -1)}
                  disabled={index === 0}
                  aria-label={`Move ${photo.name} up`}
                  className={`${BUTTON_GHOST} px-2.5 disabled:opacity-30`}
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => movePressKitPhoto(photo.id, 1)}
                  disabled={index === selectedPhotos.length - 1}
                  aria-label={`Move ${photo.name} down`}
                  className={`${BUTTON_GHOST} px-2.5 disabled:opacity-30`}
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => togglePressKitPhoto(photo.id)}
                  aria-label={`Remove ${photo.name} from press kit`}
                  className={`${BUTTON_GHOST} px-2.5`}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ol>
        )}

        {showManager && (pressMedia.length === 0 ? (
          <p className="text-sm text-zinc-400">
            No press photos yet. Upload above or{' '}
            <Link to="/media/upload-press" className="text-white underline underline-offset-4">
              open Upload Press Media
            </Link>
            .
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {pressMedia.map((photo) => {
              const isActive = selectedIds.includes(photo.id)
              return (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => togglePressKitPhoto(photo.id)}
                  aria-pressed={isActive}
                  aria-label={`${isActive ? 'Remove' : 'Add'} ${photo.name}`}
                  className={`relative overflow-hidden rounded-xl border transition ${
                    isActive ? 'border-white' : 'border-white/10 opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={photo.dataUrl} alt="" className="aspect-square w-full object-cover" />
                  {isActive && (
                    <span className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-zinc-950">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </section>
  )
}
