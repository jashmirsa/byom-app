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

// Section 2: profile photo, cover, logo and the press photo library used by the EPK.
// Images save as soon as they upload, the same as before, so the card and sidebar never show stale art.
export default function VisualsSection() {
  const { brandKit, updateBrandKit } = useAccount()
  const { pressMedia, pressKit, togglePressKitPhoto, movePressKitPhoto, addPressPhotos } = useMedia()
  const { notify } = useToast()
  const [isUploading, setIsUploading] = useState(false)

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
    <section id="builder-visuals" className="glass scroll-mt-28 flex flex-col gap-6 rounded-2xl p-6">
      <div>
        <h2 className="text-sm font-semibold text-white">2. Visuals & Brand Assets</h2>
        <p className="mt-1 text-xs text-zinc-500">Images save as soon as they upload. Changes show on your card and EPK straight away.</p>
      </div>

      <ImageDropzone
        label="Profile picture"
        hint="Square works best. Drag and zoom to frame it after upload."
        value={brandKit.profilePicture}
        onChange={(profilePicture) =>
          saveImage({ profilePicture }, profilePicture ? 'Profile picture updated' : 'Profile picture removed')
        }
        framing={FRAME_PRESETS.avatar}
        previewClassName="h-24 w-24 shrink-0 rounded-full bg-white/5 object-cover"
      />
      <ImageDropzone
        label="Cover photo"
        hint="Wide landscape image. Drag and zoom to frame it after upload."
        value={brandKit.coverPhoto}
        onChange={(coverPhoto) => saveImage({ coverPhoto }, coverPhoto ? 'Cover photo updated' : 'Cover photo removed')}
        framing={FRAME_PRESETS.cover}
        previewClassName="aspect-[16/5] w-full rounded-xl bg-white/5 object-cover"
      />
      <ImageDropzone
        label="Official logo"
        hint="PNG, JPEG, WebP or SVG (SVG up to 300 KB)."
        value={brandKit.logo}
        onChange={(logo) => saveImage({ logo }, logo ? 'Logo updated' : 'Logo removed')}
        options={LOGO_OPTIONS}
      />

      <div className="flex flex-col gap-4 border-t border-white/10 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">Press photos</h3>
            <p className="mt-1 text-xs text-zinc-500">Pick and order the photos shown in your EPK and PDF.</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-zinc-400">{selectedIds.length} selected</span>
            <label className={`${BUTTON_GHOST} cursor-pointer ${isUploading ? 'pointer-events-none opacity-60' : ''}`}>
              <Upload className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              {isUploading ? 'Uploading...' : 'Upload photos'}
              <input
                type="file"
                accept={PHOTO_ACCEPT_TYPES.join(',')}
                multiple
                onChange={handleUpload}
                className="sr-only"
                disabled={isUploading}
              />
            </label>
          </div>
        </div>

        {selectedPhotos.length > 0 && (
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

        {pressMedia.length === 0 ? (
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
        )}
      </div>
    </section>
  )
}
