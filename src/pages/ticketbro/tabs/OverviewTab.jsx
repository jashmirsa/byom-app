import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp, Check, Copy, ImagePlus, MapPin, Plus, Search, Upload, X } from 'lucide-react'
import DeleteButton from '../../../components/DeleteButton'
import { deleteEvent, isSlugAvailable, updateEvent, uploadEventImage } from '../../../lib/ticketbro/data'
import { MAX_GALLERY_FILE_BYTES, formatSlugInput, reorderList, slugify, isValidSlug } from '../../../lib/ticketbro/money'
import { AGE_RESTRICTION_CHIPS, EVENT_SOCIAL_PLATFORMS } from '../../../lib/ticketbro/branding'
import { useAuth } from '../../../context/AuthContext'
import RichTextEditor from '../components/RichTextEditor'
import { BTN_PRIMARY, BTN_SECONDARY, ErrorNote, Field, INPUT, LABEL, PANEL, Toggle } from '../components/TicketBroUi'

// datetime-local inputs work in local time, so convert to and from ISO strings explicitly.
const toLocalInput = (iso) => {
  if (!iso) return ''
  const date = new Date(iso)
  const offsetMs = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16)
}
const fromLocalInput = (value) => (value ? new Date(value).toISOString() : null)

const SLUG_BADGE = {
  checking: { label: 'Checking…', className: 'bg-white/[0.05] text-zinc-400 ring-white/10' },
  available: { label: 'Available', className: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30' },
  taken: { label: 'Already taken', className: 'bg-rose-500/15 text-rose-300 ring-rose-500/30' },
}

function SlugBadge({ status }) {
  const badge = SLUG_BADGE[status]
  if (!badge) return null
  return (
    <span role="status" className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ${badge.className}`}>
      {badge.label}
    </span>
  )
}

function Card({ title, description, children }) {
  return (
    <section className={`${PANEL} space-y-5 p-5 sm:p-6`}>
      <div>
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        {description && <p className="mt-1 text-xs text-[#8A8F98]">{description}</p>}
      </div>
      {children}
    </section>
  )
}

function PosterDropzone({ url, busy, onFile }) {
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef(null)
  const pick = (files) => {
    const file = files?.[0]
    if (file?.type.startsWith('image/')) onFile(file)
  }
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        pick(e.dataTransfer.files)
      }}
      className={`relative flex aspect-[4/5] w-full max-w-xs items-center justify-center overflow-hidden rounded-2xl border border-dashed transition ${
        dragging ? 'border-violet-400 bg-violet-500/10' : 'border-white/[0.12] bg-black/30'
      }`}
    >
      {url ? (
        <img src={url} alt="Event poster preview" className="h-full w-full object-cover" />
      ) : (
        <div className="flex flex-col items-center gap-2 px-4 text-center text-sm text-[#8A8F98]">
          <ImagePlus className="h-6 w-6" aria-hidden="true" />
          Drag a poster here
        </div>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-xl bg-black/70 px-3 py-2 text-xs font-medium text-white ring-1 ring-white/15 backdrop-blur hover:bg-black/90 disabled:opacity-50"
      >
        <Upload className="mr-1.5 inline h-3.5 w-3.5" aria-hidden="true" />
        {busy ? 'Uploading…' : url ? 'Replace poster' : 'Choose image'}
      </button>
      <input ref={inputRef} type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files)} />
    </div>
  )
}

const LOGO_SCALE_OPTIONS = [1, 1.25, 1.5, 1.8]

function LogoSlot({ label, url, busy, onFile, onRemove, invert, onInvert, scale, onScale }) {
  const inputRef = useRef(null)
  return (
    <div className="min-w-0 space-y-2">
      <span className={LABEL}>{label}</span>
      <div className="flex h-24 items-center justify-center overflow-hidden rounded-xl border border-dashed border-white/[0.12] bg-black/30 px-4">
        {url ? (
          <img
            src={url}
            alt={`${label} preview`}
            style={{ transform: `scale(${scale})` }}
            className={`max-h-14 max-w-full object-contain ${invert ? 'brightness-0 invert' : ''}`}
          />
        ) : (
          <span className="text-xs text-[#8A8F98]">No logo yet</span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} className={`${BTN_SECONDARY} px-2.5 py-1.5 text-xs`}>
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          {busy ? 'Uploading…' : url ? 'Replace' : 'Upload'}
        </button>
        {url && (
          <button type="button" onClick={onRemove} className={`${BTN_SECONDARY} px-2.5 py-1.5 text-xs`}>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Remove
          </button>
        )}
        {url && (
          <button type="button" aria-pressed={invert} onClick={() => onInvert(!invert)} className={`${BTN_SECONDARY} px-2.5 py-1.5 text-xs ${invert ? 'border-white/30 text-white' : ''}`}>
            White / Invert
          </button>
        )}
      </div>
      {url && (
        <div role="radiogroup" aria-label={`${label} size`} className="inline-flex items-center rounded-lg border border-white/[0.1] bg-black/40 p-0.5">
          {LOGO_SCALE_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={scale === option}
              onClick={() => onScale(option)}
              className={`rounded-md px-2 py-1 text-[11px] font-medium tabular-nums transition ${
                scale === option ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {option}x
            </button>
          ))}
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onFile(file)
          e.target.value = ''
        }}
      />
    </div>
  )
}

export default function OverviewTab({ event, onEventChange }) {
  const { currentUser } = useAuth()
  const navigate = useNavigate()
  const [draft, setDraft] = useState(() => ({
    title: event.title ?? '',
    slug: event.slug ?? '',
    websiteUrl: event.websiteUrl ?? '',
    posterUrl: event.posterUrl ?? '',
    galleryUrls: event.galleryUrls ?? [],
    startsAt: toLocalInput(event.startsAt),
    endsAt: toLocalInput(event.endsAt),
    isPrivate: !!event.isPrivate,
    isPublished: !!event.isPublished,
    descriptionHtml: event.descriptionHtml ?? '',
    venueName: event.venueName ?? '',
    venueAddress: event.venueAddress ?? '',
    venueLat: event.venueLat ?? null,
    venueLng: event.venueLng ?? null,
    showLocation: event.showLocation ?? true,
    organizerLogoUrl: event.organizerLogoUrl ?? '',
    venueLogoUrl: event.venueLogoUrl ?? '',
    organizerLogoInvert: event.organizerLogoInvert ?? false,
    venueLogoInvert: event.venueLogoInvert ?? false,
    organizerLogoScale: event.organizerLogoScale ?? 1,
    venueLogoScale: event.venueLogoScale ?? 1,
    coverPhotoUrl: event.coverPhotoUrl ?? '',
    socialLinks: event.socialLinks ?? [],
    ageRestriction: event.ageRestriction ?? '',
    sponsors: event.sponsors ?? [],
  }))
  const [busy, setBusy] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [venueQuery, setVenueQuery] = useState('')
  const [venueResults, setVenueResults] = useState([])
  const [dragIndex, setDragIndex] = useState(null)
  const [slugStatus, setSlugStatus] = useState('idle')
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef(null)

  useEffect(() => {
    const slug = draft.slug
    if (!slug || slug === event.slug || !isValidSlug(slug)) {
      setSlugStatus('idle')
      return undefined
    }
    setSlugStatus('checking')
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const available = await isSlugAvailable(slug, event.id)
        if (!cancelled) setSlugStatus(available ? 'available' : 'taken')
      } catch {
        if (!cancelled) setSlugStatus('idle')
      }
    }, 400)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [draft.slug, event.id, event.slug])

  useEffect(() => () => clearTimeout(copyTimer.current), [])

  const publicUrl = `${window.location.origin}/e/${draft.slug || 'your-event'}`
  const slugBlocked = slugStatus === 'taken' || slugStatus === 'checking'

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopied(true)
      clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopied(false), 1500)
    } catch {
      setError('Could not copy automatically. Select the link and copy it manually.')
    }
  }

  const set = (patch) => setDraft((current) => ({ ...current, ...patch }))
  const userId = currentUser?.id

  const uploadPoster = async (file) => {
    setBusy('poster')
    setError('')
    try {
      const url = await uploadEventImage(userId, event.id, file, 'poster')
      set({ posterUrl: url })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const addGallery = async (files) => {
    const oversize = [...files].find((file) => file.size > MAX_GALLERY_FILE_BYTES)
    if (oversize) {
      setError(`"${oversize.name}" is over 5MB. Choose a smaller image.`)
      return
    }
    setBusy('gallery')
    setError('')
    try {
      const urls = []
      for (const file of files) urls.push(await uploadEventImage(userId, event.id, file, 'gallery'))
      set({ galleryUrls: [...draft.galleryUrls, ...urls] })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const uploadLogo = async (field, label, file) => {
    setBusy(label)
    setError('')
    try {
      set({ [field]: await uploadEventImage(userId, event.id, file, label) })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const setSocial = (index, patch) => set({ socialLinks: draft.socialLinks.map((link, i) => (i === index ? { ...link, ...patch } : link)) })

  const updateSponsor = (index, patch) => set({ sponsors: draft.sponsors.map((sponsor, i) => (i === index ? { ...sponsor, ...patch } : sponsor)) })

  const uploadSponsorLogo = async (index, file) => {
    setBusy(`sponsor-${index}`)
    setError('')
    try {
      const url = await uploadEventImage(userId, event.id, file, 'sponsor-logo')
      setDraft((current) => ({
        ...current,
        sponsors: current.sponsors.map((sponsor, i) => (i === index ? { ...sponsor, logo_url: url } : sponsor)),
      }))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const searchVenue = async () => {
    if (!venueQuery.trim()) return
    setBusy('venue')
    setError('')
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(venueQuery.trim())}`,
        { headers: { Accept: 'application/json' } },
      )
      if (!response.ok) throw new Error('Location search is unavailable right now. Try again shortly.')
      const results = await response.json()
      setVenueResults(results)
      if (!results.length) setNotice('No matching places found. Try a more specific search.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const pickVenue = (result) => {
    set({
      venueAddress: result.display_name,
      venueLat: Number(result.lat),
      venueLng: Number(result.lon),
      venueName: draft.venueName || result.name || result.display_name.split(',')[0],
    })
    setVenueResults([])
    setVenueQuery('')
  }

  const save = async (submitEvent) => {
    submitEvent.preventDefault()
    setError('')
    setNotice('')
    if (!draft.title.trim()) return setError('Give the event a name before saving.')
    const slug = slugify(draft.slug)
    if (!isValidSlug(slug)) return setError('Custom URL slug can only use lowercase letters, numbers and hyphens.')
    if (draft.startsAt && draft.endsAt && new Date(draft.endsAt) < new Date(draft.startsAt)) {
      return setError('The end time is before the start time.')
    }
    setSaving(true)
    try {
      if (slug !== event.slug && !(await isSlugAvailable(slug, event.id))) {
        setSlugStatus('taken')
        return setError('That event URL is already taken. Try a different custom URL slug.')
      }
      const updated = await updateEvent(event.id, {
        title: draft.title.trim(),
        slug,
        websiteUrl: draft.websiteUrl.trim(),
        posterUrl: draft.posterUrl ?? '',
        galleryUrls: draft.galleryUrls,
        descriptionHtml: draft.descriptionHtml,
        startsAt: fromLocalInput(draft.startsAt),
        endsAt: fromLocalInput(draft.endsAt),
        isPrivate: draft.isPrivate,
        isPublished: draft.isPublished,
        venueName: draft.venueName.trim(),
        venueAddress: draft.venueAddress ?? '',
        venueLat: draft.venueLat,
        venueLng: draft.venueLng,
        showLocation: draft.showLocation,
        organizerLogoUrl: draft.organizerLogoUrl,
        venueLogoUrl: draft.venueLogoUrl,
        organizerLogoInvert: draft.organizerLogoInvert,
        venueLogoInvert: draft.venueLogoInvert,
        organizerLogoScale: draft.organizerLogoScale,
        venueLogoScale: draft.venueLogoScale,
        coverPhotoUrl: draft.coverPhotoUrl,
        socialLinks: draft.socialLinks
          .filter((link) => link.url.trim())
          .map((link) => ({ platform: link.platform, url: link.url.trim() })),
        ageRestriction: draft.ageRestriction.trim(),
        sponsors: draft.sponsors
          .filter((sponsor) => sponsor.name.trim() || sponsor.logo_url)
          .map((sponsor) => ({ id: sponsor.id, name: sponsor.name.trim(), logo_url: sponsor.logo_url ?? '', website_url: sponsor.website_url.trim(), invert: Boolean(sponsor.invert) })),
      })
      set({ slug: updated.slug })
      onEventChange(updated)
      setNotice('Saved.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const hasMap = draft.venueLat !== null && draft.venueLng !== null
  const mapSrc = hasMap
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${draft.venueLng - 0.01}%2C${draft.venueLat - 0.01}%2C${draft.venueLng + 0.01}%2C${draft.venueLat + 0.01}&layer=mapnik&marker=${draft.venueLat}%2C${draft.venueLng}`
    : null

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card title="Event details" description="The name, link and time people see on your public page.">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Event name" className="sm:col-span-2">
              {(id) => <input id={id} className={INPUT} value={draft.title} onChange={(e) => set({ title: e.target.value })} />}
            </Field>
            <Field label="Custom URL slug">
              {(id) => (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      id={id}
                      className={INPUT}
                      value={draft.slug}
                      placeholder="your-event"
                      onChange={(e) => set({ slug: formatSlugInput(e.target.value) })}
                      onBlur={() => set({ slug: slugify(draft.slug) })}
                    />
                    <SlugBadge status={slugStatus} />
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-black/30 px-3 py-2">
                    <span className="min-w-0 flex-1 truncate text-xs text-zinc-300">{publicUrl}</span>
                    <button type="button" onClick={copyLink} className={`${BTN_SECONDARY} shrink-0 px-2.5 py-1.5 text-xs`}>
                      {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                      {copied ? 'Copied' : 'Copy Link'}
                    </button>
                  </div>
                </div>
              )}
            </Field>

            <Field label="Website link">
              {(id) => (
                <input id={id} type="url" className={INPUT} value={draft.websiteUrl} placeholder="https://" onChange={(e) => set({ websiteUrl: e.target.value })} />
              )}
            </Field>
            <Field label="Starts">
              {(id) => (
                <input id={id} type="datetime-local" className={`${INPUT} tabular-nums`} value={draft.startsAt} onChange={(e) => set({ startsAt: e.target.value })} />
              )}
            </Field>
            <Field label="Ends">
              {(id) => (
                <input id={id} type="datetime-local" className={`${INPUT} tabular-nums`} value={draft.endsAt} onChange={(e) => set({ endsAt: e.target.value })} />
              )}
            </Field>
          </div>

          <div className="space-y-4 border-t border-white/[0.06] pt-5">
            <Toggle
              checked={draft.isPrivate}
              onChange={(value) => set({ isPrivate: value })}
              label="Private event"
              description="Invite or link only. Hidden from anyone without the direct link."
            />
            <Toggle
              checked={draft.isPublished}
              onChange={(value) => set({ isPublished: value })}
              label="Publish event"
              description="Makes the public page available and marks the event Live."
            />
          </div>
        </Card>

        <Card title="Poster" description="Shown on the public page and used to tint its colours.">
          <PosterDropzone url={draft.posterUrl} busy={busy === 'poster'} onFile={uploadPoster} />
        </Card>
      </div>

      <Card title="Cover photo" description="A full-width banner at the top of your public page. Optional.">
        {draft.coverPhotoUrl ? (
          <div className="relative aspect-[16/5] w-full overflow-hidden rounded-xl border border-white/[0.08] bg-black/30">
            <img src={draft.coverPhotoUrl} alt="Cover photo preview" className="h-full w-full object-cover" />
          </div>
        ) : (
          <div className="flex aspect-[16/5] w-full items-center justify-center rounded-xl border border-dashed border-white/[0.12] bg-black/30 text-sm text-[#8A8F98]">
            <ImagePlus className="mr-2 h-5 w-5" aria-hidden="true" />
            No cover photo yet
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <label className={`${BTN_SECONDARY} cursor-pointer px-3 py-2 text-xs ${busy === 'cover' ? 'pointer-events-none opacity-50' : ''}`}>
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {busy === 'cover' ? 'Uploading…' : draft.coverPhotoUrl ? 'Replace' : 'Upload cover'}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) uploadLogo('coverPhotoUrl', 'cover', file)
                e.target.value = ''
              }}
            />
          </label>
          {draft.coverPhotoUrl && (
            <button type="button" onClick={() => set({ coverPhotoUrl: '' })} className={`${BTN_SECONDARY} px-3 py-2 text-xs`}>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Remove
            </button>
          )}
        </div>
      </Card>

      <Card title="Description" description="Use headings, lists and links to tell the story of the night.">
        <RichTextEditor
          key={event.id}
          label="Event description"
          initialHtml={event.descriptionHtml}
          onChange={(html) => set({ descriptionHtml: html })}
        />
      </Card>

      <Card title="Venue & address" description="Search for the venue to place it on the map.">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-4">
            <Field label="Venue name">
              {(id) => <input id={id} className={INPUT} value={draft.venueName} onChange={(e) => set({ venueName: e.target.value })} />}
            </Field>
            <Field label="Search location">
              {(id) => (
                <div className="flex gap-2">
                  <input
                    id={id}
                    className={INPUT}
                    value={venueQuery}
                    placeholder="e.g. Cape Town Waterfront"
                    onChange={(e) => setVenueQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        searchVenue()
                      }
                    }}
                  />
                  <button type="button" onClick={searchVenue} disabled={busy === 'venue'} className={BTN_SECONDARY} aria-label="Search location">
                    <Search className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </Field>
            {venueResults.length > 0 && (
              <ul className="space-y-1 rounded-xl border border-white/[0.08] bg-black/40 p-1">
                {venueResults.map((result) => (
                  <li key={result.place_id}>
                    <button type="button" onClick={() => pickVenue(result)} className="w-full rounded-lg px-3 py-2 text-left text-xs text-zinc-300 hover:bg-white/[0.06]">
                      {result.display_name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {draft.venueAddress && <p className="flex gap-2 text-xs text-[#8A8F98]"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{draft.venueAddress}</p>}
            <Toggle
              checked={draft.showLocation}
              onChange={(value) => set({ showLocation: value })}
              label="Show location to customers"
              description="When off, the public page hides the map and address."
            />
          </div>
          <div className="aspect-video overflow-hidden rounded-xl border border-white/[0.08] bg-black/40">
            {mapSrc ? (
              <iframe
                title="Venue map preview"
                src={mapSrc}
                className="h-full w-full"
                style={{ filter: 'invert(0.92) hue-rotate(180deg) saturate(0.6) brightness(0.9)' }}
                loading="lazy"
              />

            ) : (
              <div className="flex h-full items-center justify-center text-xs text-zinc-500">Map preview appears after you pick a location</div>
            )}
          </div>
        </div>
      </Card>

      <Card title="Media gallery" description="Up to 5MB per image. Drag to reorder how they appear on the public page.">
        <div className="flex flex-wrap items-center gap-3">
          <label className={`${BTN_SECONDARY} cursor-pointer`}>
            <ImagePlus className="h-4 w-4" aria-hidden="true" /> {busy === 'gallery' ? 'Uploading…' : 'Add images'}
            <input type="file" accept="image/*" multiple className="sr-only" disabled={busy === 'gallery'} onChange={(e) => addGallery([...e.target.files])} />
          </label>
          <span className={LABEL}>{draft.galleryUrls.length} image(s)</span>
        </div>
        {draft.galleryUrls.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {draft.galleryUrls.map((url, index) => (
              <li
                key={url}
                draggable
                onDragStart={() => setDragIndex(index)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  set({ galleryUrls: reorderList(draft.galleryUrls, dragIndex, index) })
                  setDragIndex(null)
                }}
                className="group relative aspect-square cursor-grab overflow-hidden rounded-xl border border-white/[0.08]"
              >
                <img src={url} alt={`Gallery image ${index + 1}`} className="h-full w-full object-cover" />
                <span className="absolute top-2 left-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] text-white">{index + 1}</span>
                <button
                  type="button"
                  aria-label={`Remove gallery image ${index + 1}`}
                  onClick={() => set({ galleryUrls: draft.galleryUrls.filter((_, i) => i !== index) })}
                  className="absolute top-2 right-2 rounded-md bg-black/70 p-1 text-white opacity-0 transition group-hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Brand & venue" description="Logos and social links shown in the Presented By bar on your public page.">
        <div className="grid gap-5 sm:grid-cols-2">
          <LogoSlot
            label="Organizer brand logo"
            url={draft.organizerLogoUrl}
            busy={busy === 'organizer-logo'}
            onFile={(file) => uploadLogo('organizerLogoUrl', 'organizer-logo', file)}
            onRemove={() => set({ organizerLogoUrl: '' })}
            invert={draft.organizerLogoInvert}
            onInvert={(value) => set({ organizerLogoInvert: value })}
            scale={draft.organizerLogoScale}
            onScale={(value) => set({ organizerLogoScale: value })}
          />
          <LogoSlot
            label="Venue logo"
            url={draft.venueLogoUrl}
            busy={busy === 'venue-logo'}
            onFile={(file) => uploadLogo('venueLogoUrl', 'venue-logo', file)}
            onRemove={() => set({ venueLogoUrl: '' })}
            invert={draft.venueLogoInvert}
            onInvert={(value) => set({ venueLogoInvert: value })}
            scale={draft.venueLogoScale}
            onScale={(value) => set({ venueLogoScale: value })}
          />
        </div>
        <div className="space-y-3 border-t border-white/[0.06] pt-5">
          <span className={LABEL}>Social links</span>
          {draft.socialLinks.length > 0 && (
            <ul className="space-y-2">
              {draft.socialLinks.map((link, index) => (
                <li key={index} className="flex items-center gap-2">
                  <select
                    aria-label="Platform"
                    className={`${INPUT} w-36 shrink-0 sm:w-40`}
                    value={link.platform}
                    onChange={(e) => setSocial(index, { platform: e.target.value })}
                  >
                    {EVENT_SOCIAL_PLATFORMS.map((platform) => (
                      <option key={platform.key} value={platform.key}>
                        {platform.label}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Link URL"
                    className={`${INPUT} min-w-0 flex-1`}
                    value={link.url}
                    placeholder={EVENT_SOCIAL_PLATFORMS.find((platform) => platform.key === link.platform)?.placeholder}
                    onChange={(e) => setSocial(index, { url: e.target.value })}
                  />
                  <button
                    type="button"
                    aria-label="Remove social link"
                    onClick={() => set({ socialLinks: draft.socialLinks.filter((_, i) => i !== index) })}
                    className={`${BTN_SECONDARY} shrink-0 px-2.5 py-2`}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => set({ socialLinks: [...draft.socialLinks, { platform: EVENT_SOCIAL_PLATFORMS[0].key, url: '' }] })}
            className={`${BTN_SECONDARY} text-xs`}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add social link
          </button>
        </div>
      </Card>

      <Card title="Age restriction" description="Shown as a tidy info row under your ticket card.">
        <div className="flex flex-wrap gap-2">
          {AGE_RESTRICTION_CHIPS.map((chip) => {
            const active = draft.ageRestriction === chip
            return (
              <button
                key={chip}
                type="button"
                aria-pressed={active}
                onClick={() => set({ ageRestriction: chip })}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium ring-1 transition ${
                  active ? 'bg-white text-black ring-white' : 'bg-white/[0.04] text-zinc-300 ring-white/10 hover:ring-white/25'
                }`}
              >
                {chip}
              </button>
            )
          })}
        </div>
        <Field label="Custom text (optional)" hint="Replaces the chip, e.g. 18+ • Strict Door Policy">
          {(id) => (
            <input id={id} maxLength={80} className={INPUT} value={draft.ageRestriction} onChange={(e) => set({ ageRestriction: e.target.value })} />
          )}
        </Field>
      </Card>

      <Card title="Sponsors" description="Optional. Logos appear in a grid under your ticket card. Reorder with the arrows.">
        {draft.sponsors.length > 0 && (
          <ul className="space-y-3">
            {draft.sponsors.map((sponsor, index) => (
              <li key={sponsor.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-white/[0.08] bg-black/30 p-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/[0.08] bg-white/[0.03]">
                  {sponsor.logo_url ? (
                    <img src={sponsor.logo_url} alt={`${sponsor.name || 'Sponsor'} logo`} className={`max-h-10 max-w-full object-contain ${sponsor.invert ? 'brightness-0 invert' : ''}`} />
                  ) : (
                    <ImagePlus className="h-4 w-4 text-zinc-500" aria-hidden="true" />
                  )}
                </div>
                <label className={`${BTN_SECONDARY} cursor-pointer px-2.5 py-1.5 text-xs`}>
                  {busy === `sponsor-${index}` ? 'Uploading…' : sponsor.logo_url ? 'Replace logo' : 'Upload logo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    disabled={busy === `sponsor-${index}`}
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) uploadSponsorLogo(index, file)
                      e.target.value = ''
                    }}
                  />
                </label>
                {sponsor.logo_url && (
                  <button type="button" aria-pressed={Boolean(sponsor.invert)} onClick={() => updateSponsor(index, { invert: !sponsor.invert })} className={`${BTN_SECONDARY} px-2.5 py-1.5 text-xs ${sponsor.invert ? 'border-white/30 text-white' : ''}`}>
                    White / Invert
                  </button>
                )}
                <input
                  aria-label="Sponsor name"
                  placeholder="Sponsor name"
                  className={`${INPUT} min-w-0 flex-1 basis-40`}
                  value={sponsor.name}
                  onChange={(e) => updateSponsor(index, { name: e.target.value })}
                />
                <input
                  aria-label="Sponsor website"
                  placeholder="https://"
                  className={`${INPUT} min-w-0 flex-1 basis-48`}
                  value={sponsor.website_url}
                  onChange={(e) => updateSponsor(index, { website_url: e.target.value })}
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Move sponsor up"
                    disabled={index === 0}
                    onClick={() => set({ sponsors: reorderList(draft.sponsors, index, index - 1) })}
                    className={`${BTN_SECONDARY} px-2 py-2 disabled:opacity-30`}
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Move sponsor down"
                    disabled={index === draft.sponsors.length - 1}
                    onClick={() => set({ sponsors: reorderList(draft.sponsors, index, index + 1) })}
                    className={`${BTN_SECONDARY} px-2 py-2 disabled:opacity-30`}
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Remove sponsor"
                    onClick={() => set({ sponsors: draft.sponsors.filter((_, i) => i !== index) })}
                    className={`${BTN_SECONDARY} px-2 py-2`}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          onClick={() =>
            set({ sponsors: [...draft.sponsors, { id: crypto.randomUUID(), name: '', logo_url: '', website_url: '', invert: false }] })
          }
          className={`${BTN_SECONDARY} text-xs`}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add sponsor
        </button>
      </Card>

      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving || !!busy || slugBlocked} className={BTN_PRIMARY}>

          {saving ? 'Saving…' : 'Save event'}
        </button>
        {notice && <span role="status" className="text-sm text-[#8A8F98]">{notice}</span>}
      </div>

      <section className={`${PANEL} flex flex-wrap items-center justify-between gap-4 border-rose-500/20 p-5`}>
        <div>
          <h3 className="text-sm font-semibold text-white">Delete event</h3>
          <p className="mt-1 text-xs text-[#8A8F98]">Removes the event, its tiers, lineup and affiliate links. This can't be undone.</p>
        </div>
        <DeleteButton
          label="Delete event"
          onConfirm={async () => {
            try {
              await deleteEvent(event.id)
              navigate('/ticketbro')
            } catch (err) {
              setError(err.message)
            }
          }}
        />
      </section>
    </form>
  )
}
