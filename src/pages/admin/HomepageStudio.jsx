import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ImagePlus, RotateCcw, Upload, X } from 'lucide-react'
import HomepageView from '../../components/homepage/HomepageView'
import AutoplayVideo from '../../components/homepage/AutoplayVideo'
import {
  BottomCtaEditor, ColorsEditor, FeaturesEditor, FooterEditor, HeaderEditor, Section, SetupEditor, Slider, ColorField,
} from '../../components/homepage/HomepageEditors'
import PageHeader from '../../components/PageHeader'
import TextField from '../../components/TextField'
import { useToast } from '../../context/ToastContext'
import useHomepageSettings from '../../hooks/useHomepageSettings'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'
import {
  DEFAULT_HOMEPAGE, GRADIENT_ANGLES, HOMEPAGE_VIDEO_MAX_BYTES, homepageVideoExtension, normalizeHomepage,
  parseYouTubeId, removeHomepageMedia, saveHomepageSettings, uploadHomepageVideo,
} from '../../lib/homepageSettings'

const PREVIEW_WIDTH = 1280

function VideoUploader({ url, progress, onFile, onRemove }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const uploading = progress !== null

  const handleDrop = (event) => {
    event.preventDefault()
    setDragging(false)
    onFile(event.dataTransfer.files[0])
  }

  return <div className="flex flex-col gap-3">
    {url && !uploading && <AutoplayVideo key={url} src={url} className="aspect-video w-full rounded-xl border border-white/10" />}
    <div
      onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`flex flex-col items-center gap-3 rounded-xl border border-dashed p-5 text-center transition ${dragging ? 'border-white/50 bg-white/[0.06]' : 'border-white/15 bg-white/[0.02]'}`}
    >
      <ImagePlus className="h-5 w-5 text-zinc-400" aria-hidden="true" />
      <p className="text-xs text-zinc-400">Drag an .mp4 or .webm here, up to 50 MB</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" disabled={uploading} onClick={() => inputRef.current?.click()} className={`${BUTTON_GHOST} rounded-full px-4 py-2 text-xs`}>
          <Upload className="h-3.5 w-3.5" /> {url ? 'Replace video' : 'Choose video'}
        </button>
        {url && !uploading && <button type="button" onClick={onRemove} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-4 py-2 text-xs text-zinc-300 hover:bg-white/5"><X className="h-3.5 w-3.5" /> Remove</button>}
      </div>
      <input ref={inputRef} type="file" accept="video/mp4,video/webm" className="hidden" onChange={(event) => { onFile(event.target.files[0]); event.target.value = '' }} />
      {uploading && <div role="progressbar" aria-label="Upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="h-1.5 w-full overflow-hidden rounded-full bg-white/10"><div style={{ width: `${progress}%` }} className="h-full bg-white transition-all" /></div>}
    </div>
  </div>
}

// Renders the full landing page at desktop width, scaled to the column and scrolled inside its own viewport.
function LivePreview({ settings, viewportRef }) {
  const innerRef = useRef(null)
  const [scale, setScale] = useState(0.5)
  const [height, setHeight] = useState(0)

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    const measure = () => {
      const nextScale = viewport.clientWidth / PREVIEW_WIDTH
      setScale(nextScale)
      setHeight(innerRef.current.offsetHeight * nextScale)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    observer.observe(innerRef.current)
    return () => observer.disconnect()
  }, [settings, viewportRef])

  return <div ref={viewportRef} className="h-[min(80vh,860px)] w-full max-w-full overflow-y-auto overscroll-contain rounded-2xl border border-white/[0.08] bg-[#09090b]">
    <div style={{ height, position: 'relative', overflow: 'hidden' }}>
      <div ref={innerRef} inert style={{ width: PREVIEW_WIDTH, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
        <HomepageView settings={settings} sticky={false} />
      </div>
    </div>
  </div>
}

const STUDIO_TABS = [{ value: 'edit', label: 'Edit' }, { value: 'preview', label: 'Preview' }]

export default function HomepageStudio() {
  const { settings: saved, loaded, reload } = useHomepageSettings()
  const { notify } = useToast()
  const [draft, setDraft] = useState(null)
  const [uploadProgress, setUploadProgress] = useState(null)
  const [saving, setSaving] = useState(false)
  const [mobileView, setMobileView] = useState('edit')
  const viewportRef = useRef(null)

  useEffect(() => {
    if (loaded) setDraft((current) => current ?? saved)
  }, [loaded, saved])

  if (!draft) return <p className="text-sm text-zinc-400">Loading homepage settings…</p>

  const set = (key) => (event) => setDraft((current) => ({ ...current, [key]: event.target.value }))
  const setValue = (key, value) => setDraft((current) => ({ ...current, [key]: value }))
  const dirty = JSON.stringify(normalizeHomepage(draft)) !== JSON.stringify(normalizeHomepage(saved))

  const focusPreview = (target) => {
    const viewport = viewportRef.current
    const section = viewport?.querySelector(`[data-section="${target}"]`)
    if (!section) return
    const offset = section.getBoundingClientRect().top - viewport.getBoundingClientRect().top
    viewport.scrollTo({ top: viewport.scrollTop + offset, behavior: 'smooth' })
  }

  const handleVideo = async (file) => {
    const extension = file && homepageVideoExtension(file)
    if (!extension) return notify('Choose an .mp4 or .webm video.', 'error')
    if (file.size > HOMEPAGE_VIDEO_MAX_BYTES) return notify('Videos must be 50 MB or smaller.', 'error')
    setUploadProgress(0)
    try {
      const url = await uploadHomepageVideo(file, extension, setUploadProgress)
      setValue('heroVideoUrl', url)
      notify('Video uploaded. Save & publish to make it live.', 'success')
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setUploadProgress(null)
    }
  }

  const publish = async () => {
    setSaving(true)
    try {
      const next = normalizeHomepage(draft)
      await saveHomepageSettings(next)
      if (saved.heroVideoUrl && saved.heroVideoUrl !== next.heroVideoUrl) await removeHomepageMedia(saved.heroVideoUrl).catch(() => {})
      if (saved.homepageLogoUrl && saved.homepageLogoUrl !== next.homepageLogoUrl) await removeHomepageMedia(saved.homepageLogoUrl).catch(() => {})
      await reload()
      notify('Homepage published to byom.co.za.', 'success')
    } catch (error) {
      console.error('Homepage publish failed:', error)
      notify(error?.message || 'The homepage could not be published. Please try again.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return <div className="flex w-full min-w-0 max-w-full flex-col gap-6 overflow-x-hidden lg:overflow-visible">
    <PageHeader
      eyebrow="Content & Brand"
      title="Homepage Studio"
      description="Design the pre-login landing page at byom.co.za. Changes appear in the preview instantly and go live when published."
      actions={<div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
        {dirty && <span className="w-full text-xs text-amber-300 sm:w-auto">Unsaved changes</span>}
        <button type="button" disabled={!dirty || saving} onClick={() => setDraft(saved)} className={`${BUTTON_GHOST} flex-1 rounded-full px-4 py-2 text-xs sm:flex-none`}><RotateCcw className="h-3.5 w-3.5" /> Discard</button>
        <button type="button" disabled={!dirty || saving || uploadProgress !== null} onClick={publish} className={`${BUTTON_PRIMARY} flex-1 rounded-full px-5 py-2 text-xs sm:flex-none`}>{saving ? 'Publishing…' : 'Save & Publish'}</button>
      </div>}
    />

    <div role="tablist" aria-label="Studio view" className="grid w-full grid-cols-2 gap-2 rounded-full border border-white/10 bg-[#111114] p-1 lg:hidden">
      {STUDIO_TABS.map((tab) => <button key={tab.value} type="button" role="tab" aria-selected={mobileView === tab.value} onClick={() => setMobileView(tab.value)} className={`rounded-full px-4 py-2 text-xs font-medium transition ${mobileView === tab.value ? 'bg-white text-black' : 'text-zinc-300 hover:bg-white/5'}`}>{tab.label}</button>)}
    </div>

    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <div className={`${mobileView === 'edit' ? 'flex' : 'hidden'} min-w-0 w-full max-w-full flex-col gap-5 lg:flex`}>
        <Section title="Hero copy" description="The headline supports a line break, which splits it into two tones." target="hero" onFocus={focusPreview}>
          <TextField label="Headline" rows={2} value={draft.heroTitle} onChange={set('heroTitle')} />
          <TextField label="Subheadline" rows={3} value={draft.heroSubtitle} onChange={set('heroSubtitle')} />
          <TextField label="Primary button text" value={draft.heroCtaText} onChange={set('heroCtaText')} />
          <TextField label="Primary button link (optional)" placeholder="/download or https://…" value={draft.heroCtaLink} onChange={set('heroCtaLink')} />
          <p className="-mt-2 text-[11px] text-zinc-500">Leave the link empty to start sign-up instead.</p>
          <TextField label="Secondary button text" value={draft.heroSecondaryCtaText} onChange={set('heroSecondaryCtaText')} />
          <TextField label="Secondary button link (optional)" placeholder="/card/byom or https://…" value={draft.heroSecondaryCtaLink} onChange={set('heroSecondaryCtaLink')} />
          <p className="-mt-2 text-[11px] text-zinc-500">Leave the secondary link empty to hide the button.</p>
        </Section>

        <Section title="Hero showcase card" description="The interactive card on the right side of the hero." target="hero" onFocus={focusPreview}>
          <TextField label="Featured gig title" value={draft.showcaseGigTitle} onChange={set('showcaseGigTitle')} />
          <TextField label="Featured gig venue & date" value={draft.showcaseGigSubtitle} onChange={set('showcaseGigSubtitle')} />
          <TextField label="Gig badge / status" placeholder="CONFIRMED or LIVE" value={draft.showcaseGigStatus} onChange={set('showcaseGigStatus')} />
          <TextField label="Revenue value" value={draft.showcaseRevenue} onChange={set('showcaseRevenue')} />
          <TextField label="Talent card banner title" value={draft.showcaseTalentTitle} onChange={set('showcaseTalentTitle')} />
        </Section>

        <Section title="Background video" description="Plays muted on a loop behind the hero." target="hero" onFocus={focusPreview}>
          <div role="group" aria-label="Background source" className="grid grid-cols-2 gap-2">
            {[{ value: 'upload', label: 'Uploaded video (.mp4/.webm)' }, { value: 'youtube', label: 'YouTube URL' }].map((mode) => <button key={mode.value} type="button" aria-pressed={draft.bgMediaType === mode.value} onClick={() => setValue('bgMediaType', mode.value)} className={`rounded-xl border px-2 py-2 text-[11px] transition ${draft.bgMediaType === mode.value ? 'border-white/40 bg-white text-black' : 'border-white/10 text-zinc-300 hover:bg-white/5'}`}>{mode.label}</button>)}
          </div>
          {draft.bgMediaType === 'youtube' ? <>
            <TextField label="YouTube URL" placeholder="https://www.youtube.com/watch?v=…" value={draft.youtubeUrl} onChange={set('youtubeUrl')} />
            {draft.youtubeUrl && !parseYouTubeId(draft.youtubeUrl) && <p className="-mt-2 text-[11px] text-amber-300">This doesn't look like a YouTube link. Use a watch, youtu.be or embed URL.</p>}
            <p className="-mt-2 text-[11px] text-zinc-500">Plays muted and looped with controls hidden.</p>
          </> : <VideoUploader
            url={draft.heroVideoUrl}
            progress={uploadProgress}
            onFile={handleVideo}
            onRemove={() => setValue('heroVideoUrl', '')}
          />}
          <Slider label="Video opacity" value={draft.heroVideoOpacity} onChange={(value) => setValue('heroVideoOpacity', value)} />
        </Section>

        <Section title="Gradient overlay" description="Sits over the video so the text stays readable." target="hero" onFocus={focusPreview}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ColorField label="Top / start" value={draft.gradientStartColor} onChange={(value) => setValue('gradientStartColor', value)} />
            <ColorField label="Bottom / end" value={draft.gradientEndColor} onChange={(value) => setValue('gradientEndColor', value)} />
          </div>
          <div role="group" aria-label="Gradient direction" className="grid grid-cols-3 gap-2">
            {GRADIENT_ANGLES.map((angle) => <button key={angle.value} type="button" aria-pressed={draft.gradientAngle === angle.value} onClick={() => setValue('gradientAngle', angle.value)} className={`rounded-xl border px-2 py-2 text-[11px] transition ${draft.gradientAngle === angle.value ? 'border-white/40 bg-white text-black' : 'border-white/10 text-zinc-300 hover:bg-white/5'}`}>{angle.label}</button>)}
          </div>
          <Slider label="Overlay opacity" value={draft.gradientOpacity} onChange={(value) => setValue('gradientOpacity', value)} />
        </Section>

        <Section title="Promo banner" description="A frosted strip pinned at the top of the hero." target="hero" onFocus={focusPreview}>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-zinc-300">{draft.promoBannerEnabled ? 'Active' : 'Hidden'}</span>
            <button type="button" role="switch" aria-checked={draft.promoBannerEnabled} onClick={() => setValue('promoBannerEnabled', !draft.promoBannerEnabled)} className={`relative h-6 w-11 rounded-full transition ${draft.promoBannerEnabled ? 'bg-white' : 'bg-white/15'}`}>
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-black transition ${draft.promoBannerEnabled ? 'left-[22px]' : 'left-0.5'}`} />
              <span className="sr-only">Show promo banner</span>
            </button>
          </div>
          <TextField label="Badge" placeholder="NEW FEATURE" value={draft.promoBadge} onChange={set('promoBadge')} />
          <TextField label="Message" value={draft.promoText} onChange={set('promoText')} />
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Button label" value={draft.promoCtaText} onChange={set('promoCtaText')} />
            <TextField label="Button link" placeholder="/download or https://…" value={draft.promoCtaUrl} onChange={set('promoCtaUrl')} />
          </div>
          <ColorField label="Accent glow & badge" value={draft.promoAccentColor} fallback={DEFAULT_HOMEPAGE.promoAccentColor} onChange={(value) => setValue('promoAccentColor', value)} />
        </Section>

        <ColorsEditor draft={draft} setField={setValue} />
        <HeaderEditor draft={draft} setField={setValue} onFocus={focusPreview} />
        <FeaturesEditor draft={draft} setField={setValue} onFocus={focusPreview} />
        <SetupEditor draft={draft} setField={setValue} onFocus={focusPreview} />
        <BottomCtaEditor draft={draft} setField={setValue} onFocus={focusPreview} />
        <FooterEditor draft={draft} setField={setValue} onFocus={focusPreview} />
      </div>

      <div className={`${mobileView === 'preview' ? 'flex' : 'hidden'} min-w-0 w-full max-w-full flex-col gap-3 overflow-hidden lg:sticky lg:top-6 lg:flex lg:self-start lg:overflow-visible`}>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-white">Live preview</h2>
          <span className="text-[11px] text-zinc-500">Updates as you edit</span>
        </div>
        <LivePreview settings={draft} viewportRef={viewportRef} />
      </div>
    </div>
  </div>
}
