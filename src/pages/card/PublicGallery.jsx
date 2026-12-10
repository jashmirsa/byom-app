import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Download } from 'lucide-react'
import { fetchCardOwner } from '../../lib/publicCard'
import { fetchPressFolderBySlug } from '../../lib/pressFolders'
import { fetchMediaRows } from '../../lib/mediaRows'
import { BUTTON_GHOST } from '../../lib/classes'
import MediaOverlay from '../../components/MediaOverlay'

export default function PublicGallery() {
  const { username, slug } = useParams()
  const navigate = useNavigate()
  const [owner, setOwner] = useState(null)
  const [folder, setFolder] = useState(null)
  const [photos, setPhotos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lightboxId, setLightboxId] = useState(null)

  useEffect(() => {
    ;(async () => {
      try {
        const cardOwner = await fetchCardOwner(username)
        if (!cardOwner) {
          setError('Artist not found')
          setLoading(false)
          return
        }

        setOwner(cardOwner)
        const pressFolder = await fetchPressFolderBySlug(cardOwner.id, slug)
        if (!pressFolder || !pressFolder.show_on_card) {
          setError('Gallery not found')
          setLoading(false)
          return
        }

        setFolder(pressFolder)
        const mediaRows = await fetchMediaRows(cardOwner.id)
        const folderPhotos = mediaRows.pressMedia.filter((photo) => photo.folder_id === pressFolder.id)
        setPhotos(folderPhotos)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    })()
  }, [username, slug])

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--app-bg)] flex items-center justify-center">
        <div className="text-center">
          <div className="mb-4 h-8 w-8 animate-spin rounded-full border border-zinc-700 border-t-white mx-auto" />
          <p className="text-sm text-zinc-400">Loading gallery...</p>
        </div>
      </div>
    )
  }

  if (error || !folder || !owner) {
    return (
      <div className="min-h-screen bg-[var(--app-bg)] flex items-center justify-center p-4">
        <div className="glass max-w-md rounded-3xl p-8 text-center">
          <h1 className="font-display text-lg font-semibold text-white">Gallery Not Found</h1>
          <p className="mt-3 text-sm text-zinc-400">{error || 'This gallery is not available.'}</p>
          <button onClick={() => navigate(-1)} className={`${BUTTON_GHOST} mt-4 w-full`}>
            Go Back
          </button>
        </div>
      </div>
    )
  }

  const lightboxPhoto = photos.find((p) => p.id === lightboxId)

  const downloadPhoto = (photo) => {
    const link = document.createElement('a')
    link.href = photo.dataUrl
    link.download = `${photo.name.replace(/\.[^.]+$/, '') || 'press-photo'}.jpg`
    link.click()
  }

  return (
    <div className="min-h-screen bg-[var(--app-bg)]">
      {/* Header */}
      <div className="glass sticky top-0 z-40 border-b border-white/5 backdrop-blur-xl">
        <div className="mx-auto max-w-6xl px-4 pb-4 pt-16 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate(`/card/${username}`)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 hover:bg-white/5 transition"
              aria-label="Back to booking card"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="flex-1 min-w-0">
              <h1 className="font-display text-lg font-semibold text-white truncate">{folder.title}</h1>
              {folder.description && (
                <p className="text-xs text-zinc-400 truncate">{folder.description}</p>
              )}
            </div>
            <span className="shrink-0 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-zinc-300">
              {photos.length} photos
            </span>
          </div>
        </div>
      </div>

      {/* Gallery */}
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {photos.length === 0 ? (
          <div className="glass rounded-2xl p-8 text-center">
            <p className="text-sm text-zinc-400">No photos in this gallery yet.</p>
          </div>
        ) : (
          <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
            {photos.map((photo) => (
              <figure
                key={photo.id}
                className="group relative mb-4 break-inside-avoid overflow-hidden rounded-2xl border border-white/10 bg-black/40 backdrop-blur-sm cursor-pointer"
              >
                <img
                  src={photo.dataUrl}
                  alt={photo.name}
                  className="block h-auto w-full"
                  onClick={() => setLightboxId(photo.id)}
                />

                <div className="absolute left-3 top-3 z-10">
                  <span className="rounded-full bg-black/60 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-zinc-200">
                    {photo.category}
                  </span>
                </div>

                <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/70 opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => setLightboxId(photo.id)}
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-black/40 text-white hover:bg-white hover:text-black transition"
                    aria-label="View full size"
                  >
                    <span className="text-sm font-medium">+</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadPhoto(photo)}
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-black/40 text-white hover:bg-white hover:text-black transition"
                    aria-label="Download"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                </div>
              </figure>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox */}
      {lightboxPhoto && (
        <MediaOverlay label={lightboxPhoto.name} onClose={() => setLightboxId(null)}>
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <img
              src={lightboxPhoto.dataUrl}
              alt={lightboxPhoto.name}
              className="max-h-[78vh] w-auto max-w-full rounded-2xl object-contain"
            />
          </div>
          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => downloadPhoto(lightboxPhoto)}
              className={BUTTON_GHOST}
            >
              <Download className="h-4 w-4" />
              Download
            </button>
            <p className="text-xs text-zinc-300">
              {lightboxPhoto.name} · {lightboxPhoto.category}
            </p>
          </div>
        </MediaOverlay>
      )}
    </div>
  )
}
