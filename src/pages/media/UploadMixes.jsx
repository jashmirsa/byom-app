import { useState } from 'react'
import { Copy, Play, Star, Trash2 } from 'lucide-react'
import GlassCard from '../../components/GlassCard'
import MediaOverlay from '../../components/MediaOverlay'
import PageHeader from '../../components/PageHeader'
import SaveChangesButton from '../../components/SaveChangesButton'
import TextField from '../../components/TextField'
import { useMedia } from '../../context/MediaContext'
import { useToast } from '../../context/ToastContext'
import { useSaveAction } from '../../hooks/useSaveAction'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'
import { extractYouTubeId, youtubeEmbedUrl, youtubeThumbnail, youtubeWatchUrl } from '../../lib/media'
import { parseIsoDate } from '../../lib/format'

const EMPTY_FORM = { youtubeUrl: '', title: '', genre: '', duration: '', featured: false }

const dateFormatter = new Intl.DateTimeFormat('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })

export default function UploadMixes() {
  const { youtubeMixes, addMix, updateMix, deleteMix, saveMedia, mediaDirty } = useMedia()
  const { notify } = useToast()
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [playingMix, setPlayingMix] = useState(null)

  const mediaSave = useSaveAction(saveMedia, mediaDirty)
  const saveButton = <SaveChangesButton status={mediaSave.status} dirty={mediaDirty} onClick={mediaSave.run} />

  const previewId = extractYouTubeId(form.youtubeUrl)

  const setField = (key) => (event) => {
    const value = event.target.value
    setForm((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = {}
    if (!form.youtubeUrl.trim()) nextErrors.youtubeUrl = 'Paste a YouTube link.'
    else if (!previewId) nextErrors.youtubeUrl = 'That does not look like a YouTube video link.'
    if (!form.title.trim()) nextErrors.title = 'Add a mix title.'

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    const mix = addMix(form)
    if (!mix) return
    setForm(EMPTY_FORM)
    setErrors({})
    const saved = await saveMedia()
    if (saved.ok) notify('Mix added and saved')
    else notify(`Mix added but not saved: ${saved.error}`, 'error')
  }

  const copyLink = async (mix) => {
    try {
      await navigator.clipboard.writeText(youtubeWatchUrl(mix.youtubeId))
      notify('Mix link copied')
    } catch {
      notify('Could not copy the link', 'error')
    }
  }

  const toggleFeatured = (mix) => {
    updateMix(mix.id, { featured: !mix.featured })
    notify(mix.featured ? 'Removed from featured mixes' : 'Featured on your press kit', 'info')
  }

  const removeMix = (mix) => {
    deleteMix(mix.id)
    notify(`${mix.title} removed`, 'info')
  }

  return (
    <>
      <PageHeader
        eyebrow="Media Kit & Press"
        title="Upload Mixes"
        description="Add YouTube mixes to your library. Featured mixes appear in your press kit."
        actions={saveButton}
      />

      <GlassCard className="mb-6">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <TextField
            label="YouTube link"
            value={form.youtubeUrl}
            onChange={setField('youtubeUrl')}
            error={errors.youtubeUrl}
            placeholder="https://youtu.be/..."
            wide
          />
          {previewId && (
            <div className="md:col-span-2">
              <img
                src={youtubeThumbnail(previewId)}
                alt="Thumbnail preview"
                className="aspect-video w-full max-w-md rounded-xl border border-white/10 object-cover"
              />
            </div>
          )}
          <TextField label="Mix title" value={form.title} onChange={setField('title')} error={errors.title} placeholder="Sunset Session Vol. 3" />
          <TextField label="Genre" value={form.genre} onChange={setField('genre')} placeholder="Afro-house" />
          <TextField label="Duration" value={form.duration} onChange={setField('duration')} placeholder="58:20" />
          <div className="flex flex-col justify-end gap-2">
            <button
              type="button"
              aria-pressed={form.featured}
              onClick={() => setForm((current) => ({ ...current, featured: !current.featured }))}
              className={`${BUTTON_GHOST} w-fit`}
            >
              <Star className={`h-4 w-4 ${form.featured ? 'fill-white' : ''}`} />
              {form.featured ? 'Featured on press kit' : 'Feature on press kit'}
            </button>
          </div>
          <div className="md:col-span-2">
            <button type="submit" className={BUTTON_PRIMARY}>
              Add mix
            </button>
          </div>
        </form>
      </GlassCard>

      {youtubeMixes.length === 0 ? (
        <GlassCard>
          <p className="py-10 text-center text-sm text-zinc-400">No mixes yet. Paste a YouTube link above to add one.</p>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {youtubeMixes.map((mix) => (
            <article key={mix.id} className="glass group flex flex-col overflow-hidden rounded-2xl">
              <button
                type="button"
                onClick={() => setPlayingMix(mix)}
                aria-label={`Play ${mix.title}`}
                className="relative aspect-video w-full overflow-hidden"
              >
                <img
                  src={youtubeThumbnail(mix.youtubeId)}
                  alt=""
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                />
                <span className="absolute inset-0 flex items-center justify-center bg-midnight-950/30 opacity-0 transition group-hover:opacity-100">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-zinc-950">
                    <Play className="ml-0.5 h-5 w-5" />
                  </span>
                </span>
              </button>

              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="truncate text-sm font-semibold text-white">{mix.title}</h3>
                  {mix.featured && (
                    <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-zinc-950">
                      Featured
                    </span>
                  )}
                </div>
                <p className="truncate text-[11px] uppercase tracking-[0.12em] text-zinc-400">
                  {mix.genre || 'Mix'} · {mix.duration || 'Duration TBC'} · {dateFormatter.format(parseIsoDate(mix.date))}
                </p>
                <div className="mt-auto flex flex-wrap gap-2 pt-2">
                  <button type="button" onClick={() => copyLink(mix)} className={BUTTON_GHOST}>
                    <Copy className="h-4 w-4" />
                    Copy link
                  </button>
                  <button type="button" onClick={() => toggleFeatured(mix)} aria-pressed={mix.featured} className={BUTTON_GHOST}>
                    <Star className={`h-4 w-4 ${mix.featured ? 'fill-white' : ''}`} />
                    {mix.featured ? 'Unfeature' : 'Feature'}
                  </button>
                  <button type="button" onClick={() => removeMix(mix)} aria-label={`Delete ${mix.title}`} className={`${BUTTON_GHOST} px-3`}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {playingMix && (
        <MediaOverlay label={playingMix.title} onClose={() => setPlayingMix(null)}>
          <div className="aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black">
            <iframe
              src={youtubeEmbedUrl(playingMix.youtubeId)}
              title={playingMix.title}
              className="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </MediaOverlay>
      )}

      <div className="mt-6 flex justify-end">{saveButton}</div>
    </>
  )
}
