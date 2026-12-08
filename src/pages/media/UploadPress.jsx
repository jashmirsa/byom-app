import { useState } from 'react'
import { Check, Download, Maximize2, Trash2, Upload } from 'lucide-react'
import GlassCard from '../../components/GlassCard'
import MediaOverlay from '../../components/MediaOverlay'
import PageHeader from '../../components/PageHeader'
import SaveChangesButton from '../../components/SaveChangesButton'
import Segmented from '../../components/Segmented'
import { useMedia } from '../../context/MediaContext'
import { useToast } from '../../context/ToastContext'
import { useSaveAction } from '../../hooks/useSaveAction'
import { BUTTON_GHOST } from '../../lib/classes'
import {
  PHOTO_ACCEPT_TYPES,
  PHOTO_CATEGORIES,
  PHOTO_FILTERS,
  PHOTO_MAX_BYTES,
  readPressPhoto,
} from '../../lib/media'

const CATEGORY_OPTIONS = PHOTO_CATEGORIES.map((category) => ({ value: category, label: category }))
const FILTER_OPTIONS = PHOTO_FILTERS.map((filter) => ({ value: filter, label: filter }))

const ICON_BUTTON =
  'flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-black/40 text-white transition hover:bg-white hover:text-zinc-950'

export default function UploadPress() {
  const { pressMedia, pressKit, addPressPhotos, updatePressPhoto, deletePressPhoto, togglePressKitPhoto, saveMedia, mediaDirty } = useMedia()
  const { notify } = useToast()
  const [uploadCategory, setUploadCategory] = useState(PHOTO_CATEGORIES[0])
  const [filter, setFilter] = useState('All')
  const [isDragging, setIsDragging] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [lightboxId, setLightboxId] = useState(null)

  const selectedIds = pressKit.selectedImageIds
  const visiblePhotos = filter === 'All' ? pressMedia : pressMedia.filter((photo) => photo.category === filter)
  const lightboxPhoto = pressMedia.find((photo) => photo.id === lightboxId) ?? null

  const mediaSave = useSaveAction(saveMedia, mediaDirty)
  const saveButton = <SaveChangesButton status={mediaSave.status} dirty={mediaDirty} onClick={mediaSave.run} />

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList ?? [])
    const accepted = files.filter((file) => PHOTO_ACCEPT_TYPES.includes(file.type) && file.size <= PHOTO_MAX_BYTES)
    if (accepted.length === 0) {
      notify('Upload JPG, PNG or WEBP images under 15 MB.', 'error')
      return
    }

    setIsProcessing(true)
    try {
      const photos = []
      // Sequential processing keeps memory use low for large batches.
      for (const file of accepted) {
        const image = await readPressPhoto(file)
        photos.push({ name: file.name, category: uploadCategory, ...image })
      }
      addPressPhotos(photos)
      const skipped = files.length - accepted.length
      notify(`${photos.length} photo${photos.length === 1 ? '' : 's'} added${skipped ? `, ${skipped} skipped` : ''}`)
    } catch {
      notify('One of those images could not be read.', 'error')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setIsDragging(false)
    handleFiles(event.dataTransfer.files)
  }

  const toggleInclude = (photo) => {
    togglePressKitPhoto(photo.id)
  }

  const downloadPhoto = (photo) => {
    const link = document.createElement('a')
    link.href = photo.dataUrl
    link.download = `${photo.name.replace(/\.[^.]+$/, '') || 'press-photo'}.jpg`
    link.click()
  }

  const removePhoto = (photo) => {
    deletePressPhoto(photo.id)
    notify(`${photo.name} removed`, 'info')
  }

  return (
    <>
      <PageHeader
        eyebrow="Media Kit & Press"
        title="Upload Press Media"
        description="Add press shots, live photos and brand imagery. Selected photos flow into your press kit."
        actions={saveButton}
      />

      <GlassCard className="mb-6">
        <div className="flex flex-col gap-5">
          <div
            onDragOver={(event) => {
              event.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed px-6 py-10 text-center transition ${
              isDragging ? 'border-white bg-white/10' : 'border-white/20 bg-white/[0.02]'
            }`}
          >
            <Upload className="h-6 w-6 text-zinc-300" />
            <p className="text-sm text-zinc-200">Drag photos here, or choose files</p>
            <p className="text-xs text-zinc-500">JPG, PNG or WEBP, up to 15 MB each</p>
            <label className={`${BUTTON_GHOST} cursor-pointer ${isProcessing ? 'pointer-events-none opacity-60' : ''}`}>
              {isProcessing ? 'Processing...' : 'Choose files'}
              <input
                type="file"
                multiple
                accept={PHOTO_ACCEPT_TYPES.join(',')}
                className="sr-only"
                onChange={(event) => {
                  handleFiles(event.target.files)
                  event.target.value = ''
                }}
              />
            </label>
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-xs uppercase tracking-[0.14em] text-zinc-500">Tag new uploads as</p>
            <Segmented label="Category for new uploads" options={CATEGORY_OPTIONS} value={uploadCategory} onChange={setUploadCategory} />
          </div>
        </div>
      </GlassCard>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented label="Filter by category" options={FILTER_OPTIONS} value={filter} onChange={setFilter} />
        <p className="text-xs text-zinc-400">
          {selectedIds.length} in press kit
        </p>
      </div>

      {visiblePhotos.length === 0 ? (
        <GlassCard>
          <p className="py-10 text-center text-sm text-zinc-400">
            {pressMedia.length === 0 ? 'No press media yet. Upload your first photos above.' : 'No photos in this category.'}
          </p>
        </GlassCard>
      ) : (
        <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
          {visiblePhotos.map((photo) => {
            const isIncluded = selectedIds.includes(photo.id)
            return (
              <figure
                key={photo.id}
                className="group relative mb-4 break-inside-avoid overflow-hidden rounded-2xl border border-white/10 bg-midnight-950"
              >
                <img src={photo.dataUrl} alt={photo.name} className="block h-auto w-full" />

                <div className="absolute left-3 top-3 z-10 flex gap-2">
                  <span className="rounded-full bg-black/60 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-zinc-200">
                    {photo.category}
                  </span>
                  {isIncluded && (
                    <span className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-zinc-950">
                      <Check className="h-3 w-3" />
                      In press kit
                    </span>
                  )}
                </div>

                <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-2 bg-midnight-950/70 opacity-0 backdrop-blur-sm transition group-focus-within:opacity-100 group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => toggleInclude(photo)}
                    aria-pressed={isIncluded}
                    aria-label={isIncluded ? 'Remove from press kit' : 'Include in press kit'}
                    title={isIncluded ? 'Remove from press kit' : 'Include in press kit'}
                    className={`${ICON_BUTTON} ${isIncluded ? 'bg-white text-zinc-950' : ''}`}
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => setLightboxId(photo.id)} aria-label="Preview photo" title="Preview" className={ICON_BUTTON}>
                    <Maximize2 className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => downloadPhoto(photo)} aria-label="Download photo" title="Download" className={ICON_BUTTON}>
                    <Download className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => removePhoto(photo)} aria-label="Delete photo" title="Delete" className={ICON_BUTTON}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <select
                    aria-label="Change category"
                    value={photo.category}
                    onChange={(event) => updatePressPhoto(photo.id, { category: event.target.value })}
                    className="absolute bottom-3 left-1/2 w-40 -translate-x-1/2 rounded-lg border border-white/20 bg-black/70 px-2 py-1 text-xs text-white"
                  >
                    {PHOTO_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>
              </figure>
            )
          })}
        </div>
      )}

      {lightboxPhoto && (
        <MediaOverlay label={lightboxPhoto.name} onClose={() => setLightboxId(null)}>
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <img
              src={lightboxPhoto.dataUrl}
              alt={lightboxPhoto.name}
              className="max-h-[78vh] w-auto max-w-full rounded-2xl object-contain"
            />
          </div>
          <p className="truncate text-center text-xs text-zinc-300">
            {lightboxPhoto.name} · {lightboxPhoto.category}
          </p>
        </MediaOverlay>
      )}

      <div className="mt-6 flex justify-end">{saveButton}</div>
    </>
  )
}
