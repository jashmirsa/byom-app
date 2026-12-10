import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Download, FileText, Folder, Image, X } from 'lucide-react'
import VerifiedBadge from '../../components/VerifiedBadge'
import { fetchCardOwner } from '../../lib/publicCard'
import { fetchMediaRows } from '../../lib/mediaRows'
import { fetchPublicPressFolders } from '../../lib/pressFolders'
import { PHOTO_CATEGORIES, slugify } from '../../lib/media'
import { downloadPressKitPdf } from '../../lib/pressKitPdf'
import { saveBlob } from '../../lib/fileDelivery'

const FILTERS = ['All', ...PHOTO_CATEGORIES]

function PhotoDownload({ photo, ownerName, compact = false }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const download = async () => {
    setBusy(true)
    setError('')
    try {
      const response = await fetch(photo.dataUrl)
      if (!response.ok) throw new Error('Photo download failed')
      const blob = await response.blob()
      const ext = blob.type.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg'
      await saveBlob(blob, `${slugify(ownerName) || 'press'}-${slugify(photo.name?.replace(/\.[^.]+$/, '')) || 'photo'}.${ext}`)
    } catch {
      setError('Download failed')
    } finally {
      setBusy(false)
    }
  }
  return <span className="inline-flex flex-col items-end gap-1">
    <button type="button" disabled={busy} onClick={download} className={`inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-black/50 text-sm text-white transition hover:border-white/30 hover:bg-white/10 disabled:opacity-50 ${compact ? 'px-3 py-2' : 'px-4 py-2.5'}`}>
      <Download className="h-4 w-4" />{busy ? 'Preparing…' : 'Download'}
    </button>
    {error && <span role="status" className="text-[10px] text-red-300">{error}</span>}
  </span>
}

function PageMessage({ title, text }) {
  return <main className="flex min-h-screen items-center justify-center bg-[#08090c] p-5 text-center text-white"><div className="glass max-w-md rounded-3xl p-8"><h1 className="font-display text-lg uppercase">{title}</h1><p className="mt-3 text-sm text-zinc-400">{text}</p></div></main>
}

export default function PublicEpk() {
  const { username = '' } = useParams()
  const [owner, setOwner] = useState(null)
  const [media, setMedia] = useState(null)
  const [folders, setFolders] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadedUsername, setLoadedUsername] = useState('')
  const [filter, setFilter] = useState('All')
  const [activeFolder, setActiveFolder] = useState(null)
  const [slideIndex, setSlideIndex] = useState(0)
  const [lightbox, setLightbox] = useState(null)
  const [busy, setBusy] = useState(false)
  const [downloadError, setDownloadError] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const artist = await fetchCardOwner(username)
        if (!artist) {
          if (!cancelled) setOwner(null)
          return
        }
        const [artistMedia, publicFolders] = await Promise.all([
          fetchMediaRows(artist.id),
          fetchPublicPressFolders(artist.id),
        ])
        if (!cancelled) {
          setOwner(artist)
          setMedia(artistMedia)
          setFolders(publicFolders)
        }
      } catch {
        if (!cancelled) setOwner(null)
      } finally {
        if (!cancelled) {
          setLoadedUsername(username)
          setLoading(false)
        }
      }
    })()
    return () => { cancelled = true }
  }, [username])

  const pressMedia = media?.pressMedia ?? []
  const pressKit = media?.pressKit
  const selectedPhotos = (pressKit?.selectedImageIds ?? [])
    .map((id) => pressMedia.find((photo) => photo.id === id)).filter(Boolean)
  const currentSlide = selectedPhotos[slideIndex] ?? null
  const folderPhotos = activeFolder ? pressMedia.filter((photo) => photo.folder_id === activeFolder.id) : null
  const gridPhotos = (folderPhotos ?? pressMedia).filter((photo) => filter === 'All' || photo.category === filter)
  const name = owner?.brandKit?.displayName || pressKit?.displayName || username
  const filenameBase = slugify(name) || 'press-media'

  const downloadAll = async () => {
    setBusy(true)
    setDownloadError('')
    try {
      const photos = pressMedia.filter((photo) => photo.dataUrl)
      if (!photos.length) throw new Error('No press images are available to download.')
      for (const [index, photo] of photos.entries()) {
        const response = await fetch(photo.dataUrl)
        if (!response.ok) throw new Error(`Could not download ${photo.name || 'a press photo'}.`)
        const blob = await response.blob()
        const ext = blob.type.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg'
        const fileName = `${filenameBase}-${String(index + 1).padStart(2, '0')}-${slugify(photo.name?.replace(/\.[^.]+$/, '')) || 'photo'}.${ext}`
        const objectUrl = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = objectUrl
        link.download = fileName
        document.body.appendChild(link)
        link.click()
        link.remove()
        setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
        await new Promise((resolve) => setTimeout(resolve, 250))
      }
    } catch (error) {
      setDownloadError(error.message || 'The press pack could not be downloaded.')
    } finally {
      setBusy(false)
    }
  }

  const downloadPdf = async () => {
    if (!pressKit) return
    setBusy(true)
    setDownloadError('')
    try {
      await downloadPressKitPdf({ kit: pressKit, role: owner?.accountType === 'influencer' ? 'influencer' : 'dj', photos: selectedPhotos, mixes: [], verified: owner?.isVerified, logo: '' , mediaOnly: true })
    } catch {
      setDownloadError('The PDF could not be generated. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  if (loading || loadedUsername !== username) return <PageMessage title="Press Media Kit" text="Loading press images…" />
  if (!owner || !media) return <PageMessage title="Press kit unavailable" text="This public press media kit could not be found." />

  const stepSlide = (delta) => setSlideIndex((index) => (index + delta + selectedPhotos.length) % selectedPhotos.length)

  return (
    <main className="min-h-screen bg-[#08090c] text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#08090c]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 pb-4 pt-16 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {owner.brandKit.profilePicture ? <img src={owner.brandKit.profilePicture} alt="" className="h-11 w-11 rounded-full border border-white/15 object-cover" /> : <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 font-display text-sm">{name.slice(0, 1).toUpperCase()}</div>}
            <div className="min-w-0"><div className="flex items-center gap-2"><h1 className="truncate font-display text-sm font-semibold uppercase tracking-wide sm:text-base">{name}</h1>{owner.isVerified && <VerifiedBadge className="h-4 w-4" />}</div><p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-zinc-400">Press Media Kit</p></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={downloadAll} disabled={busy} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs font-medium text-white transition hover:bg-white/10 disabled:opacity-50 sm:px-4"><Download className="h-4 w-4" />{busy ? 'Preparing…' : 'Download All'}</button>
            <button type="button" onClick={downloadPdf} disabled={busy || selectedPhotos.length === 0} className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-50 sm:px-4"><FileText className="h-4 w-4" />Download PDF</button>
          </div>
          <p className="mt-2 text-right text-[11px] text-zinc-500">Press images download individually at full resolution.</p>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10">
        {downloadError && <p role="status" className="mb-4 rounded-xl border border-red-400/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">{downloadError}</p>}
        {selectedPhotos.length > 0 && currentSlide && <section aria-label="Featured press photos" className="mb-10">
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-black/30">
            <button type="button" onClick={() => setLightbox(currentSlide)} aria-label="Open full screen preview" className="block h-[300px] w-full sm:h-[460px] lg:h-[560px]"><img src={currentSlide.dataUrl} alt={currentSlide.name || 'Featured press photo'} className="h-full w-full object-contain" /></button>
            <button type="button" onClick={() => stepSlide(-1)} aria-label="Previous featured photo" className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/60 backdrop-blur hover:bg-black/80"><ArrowLeft className="h-5 w-5" /></button>
            <button type="button" onClick={() => stepSlide(1)} aria-label="Next featured photo" className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/60 backdrop-blur hover:bg-black/80"><ArrowRight className="h-5 w-5" /></button>
            <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-t from-black/90 to-transparent px-4 pb-4 pt-10 sm:px-6 sm:pb-6"><div><p className="font-medium text-white">{currentSlide.name || 'Featured press photo'}</p><p className="mt-1 text-xs text-zinc-300">{currentSlide.category}</p></div><PhotoDownload photo={currentSlide} ownerName={name} /></div>
          </div>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-2">{selectedPhotos.map((photo, index) => <button key={photo.id} type="button" onClick={() => setSlideIndex(index)} aria-label={`Show featured photo ${index + 1}`} aria-current={index === slideIndex} className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg border transition sm:h-20 sm:w-28 ${index === slideIndex ? 'border-white' : 'border-white/10 opacity-60 hover:opacity-100'}`}><img src={photo.dataUrl} alt="" className="h-full w-full object-cover" /></button>)}</div>
        </section>}

        <section>
          <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div><h2 className="font-display text-lg font-semibold uppercase tracking-wide">Press Images</h2><p className="mt-1 text-sm text-zinc-400">{gridPhotos.length} image{gridPhotos.length === 1 ? '' : 's'} available to download</p></div>
            <div className="flex flex-wrap gap-2">{FILTERS.map((item) => <button key={item} type="button" onClick={() => { setFilter(item); setActiveFolder(null) }} aria-pressed={!activeFolder && filter === item} className={`rounded-full border px-3 py-2 text-xs transition ${!activeFolder && filter === item ? 'border-white bg-white text-zinc-950' : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/10'}`}>{item}</button>)}</div>
          </div>

          {folders.length > 0 && <div className="mb-6">
            <div className="mb-3 flex items-center justify-between"><h3 className="font-display text-xs font-medium uppercase tracking-[0.15em] text-zinc-300">Show Folders</h3>{activeFolder && <button type="button" onClick={() => setActiveFolder(null)} className="text-xs text-zinc-400 hover:text-white">All press images</button>}</div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{folders.map((folder) => <button key={folder.id} type="button" onClick={() => { setActiveFolder(folder); setFilter('All') }} className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${activeFolder?.id === folder.id ? 'border-white/40 bg-white/10' : 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]'}`}>
              {folder.cover_image_url ? <img src={folder.cover_image_url} alt="" className="h-14 w-16 rounded-lg object-cover" /> : <span className="flex h-14 w-16 items-center justify-center rounded-lg bg-white/5"><Folder className="h-5 w-5 text-zinc-300" /></span>}
              <span className="min-w-0"><span className="block truncate text-sm font-medium text-white">{folder.title}</span><span className="mt-1 block truncate text-xs text-zinc-400">{folder.description || 'Show gallery'}</span></span>
            </button>)}</div>
          </div>}

          {gridPhotos.length ? <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{gridPhotos.map((photo) => <article key={photo.id} className="group overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
            <button type="button" onClick={() => setLightbox(photo)} className="block aspect-[4/3] w-full overflow-hidden bg-black/40"><img src={photo.dataUrl} alt={photo.name || 'Press image'} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" /></button>
            <div className="flex items-center justify-between gap-2 p-3"><div className="min-w-0"><p className="truncate text-sm font-medium text-white">{photo.name || 'Press image'}</p><p className="mt-1 text-xs text-zinc-400">{photo.category}</p></div><PhotoDownload photo={photo} ownerName={name} compact /></div>
          </article>)}</div> : <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-16 text-center"><Image className="mx-auto h-7 w-7 text-zinc-500" /><p className="mt-3 text-sm text-zinc-400">No press images in this view.</p></div>}
        </section>
      </div>

      {lightbox && <div role="dialog" aria-modal="true" aria-label="Press photo preview" onClick={() => setLightbox(null)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"><button type="button" aria-label="Close preview" onClick={() => setLightbox(null)} className="absolute right-4 top-4 rounded-full border border-white/20 bg-black/50 p-2 text-white"><X className="h-5 w-5" /></button><img src={lightbox.dataUrl} alt={lightbox.name || 'Press photo'} onClick={(event) => event.stopPropagation()} className="max-h-[82vh] max-w-full rounded-xl object-contain" /><div onClick={(event) => event.stopPropagation()} className="absolute bottom-5 flex items-center gap-4 rounded-2xl border border-white/10 bg-black/70 px-4 py-3"><span className="max-w-[45vw] truncate text-sm">{lightbox.name || 'Press image'}</span><PhotoDownload photo={lightbox} ownerName={name} compact /></div></div>}
    </main>
  )
}
