import { useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp, Check, Copy, Download, Loader2, Plus, Trash2, Upload, X } from 'lucide-react'
import EpkPreview from '../../components/EpkPreview'
import GlassCard from '../../components/GlassCard'
import PageHeader from '../../components/PageHeader'
import SaveChangesButton from '../../components/SaveChangesButton'
import Segmented from '../../components/Segmented'
import SocialPlatformIcon from '../../components/SocialPlatformIcon'
import TextField from '../../components/TextField'
import { ACCOUNT_TYPES, useAccount } from '../../context/AccountContext'
import { useAdmin } from '../../context/AdminContext'
import { useMedia } from '../../context/MediaContext'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'
import { useSaveAction } from '../../hooks/useSaveAction'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../../lib/classes'
import {
  KIT_LINK_FIELDS,
  PHOTO_ACCEPT_TYPES,
  PHOTO_CATEGORIES,
  PHOTO_MAX_BYTES,
  PRESS_THEMES,
  createId,
  readPressPhoto,
  slugify,
  splitList,
} from '../../lib/media'
import { downloadPressKitPdf } from '../../lib/pressKitPdf'
import { exportCardAsImage } from '../../lib/exportCardAsImage'

// Keeps raw text while typing so commas and spaces are not stripped mid-entry.
function TagEditor({ label, placeholder, initialTags, onCommit }) {
  const [draft, setDraft] = useState(initialTags.join(', '))
  return (
    <TextField
      label={label}
      value={draft}
      placeholder={placeholder}
      wide
      onChange={(event) => {
        setDraft(event.target.value)
        onCommit(splitList(event.target.value))
      }}
    />
  )
}

export default function PressKit() {
  const { currentUser } = useAuth()
  const { accountType, isDJ, isVerified, brandKit } = useAccount()
  const { settings } = useAdmin()
  const pdfEnabled = settings.toggles.pdfExports
  const { pressMedia, pressKit, youtubeMixes, updatePressKit, togglePressKitPhoto, movePressKitPhoto, addPressPhotos, saveMedia, mediaDirty } = useMedia()
  const { notify } = useToast()
  const [isExporting, setIsExporting] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const cardRef = useRef(null)

  const role = accountType === ACCOUNT_TYPES.DJ ? 'dj' : 'influencer'
  const selectedIds = pressKit.selectedImageIds
  const selectedPhotos = selectedIds.map((id) => pressMedia.find((photo) => photo.id === id)).filter(Boolean)
  const featuredMixes = isDJ && pressKit.showFeaturedMixes ? youtubeMixes.filter((mix) => mix.featured) : []
  const publicLink = `${window.location.origin}/epk/${currentUser?.brandKit?.username || slugify(pressKit.displayName) || 'artist'}`
  const highlights = pressKit.highlights[role] ?? []

  const pressSave = useSaveAction(saveMedia, mediaDirty)
  const saveButton = <SaveChangesButton status={pressSave.status} dirty={mediaDirty} onClick={pressSave.run} />

  const field = (key) => (event) => updatePressKit({ [key]: event.target.value })
  const setLink = (key) => (event) => updatePressKit({ links: { ...pressKit.links, [key]: event.target.value } })
  const setTags = (next) => updatePressKit({ tags: { ...pressKit.tags, [role]: next } })
  const setHighlights = (next) => updatePressKit({ highlights: { ...pressKit.highlights, [role]: next } })
  const updateHighlight = (id, patch) =>
    setHighlights(highlights.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  const addHighlight = () => setHighlights([...highlights, { id: createId('hl'), label: '', value: '' }])
  const removeHighlight = (id) => setHighlights(highlights.filter((item) => item.id !== id))

  const togglePhoto = (photo) => togglePressKitPhoto(photo.id)

  // Uploads go straight into the library and the kit, so no separate trip to Press Media is needed.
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

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicLink)
      notify('Public kit link copied')
    } catch {
      notify('Could not copy the link', 'error')
    }
  }

  const exportPdf = async () => {
    if (!pdfEnabled) return
    // Press kit fields fall back to the account profile, so a new user's saved details still appear.
    const kit = {
      ...pressKit,
      displayName: pressKit.displayName || brandKit.displayName,
      tagline: pressKit.tagline || brandKit.tagline,
      location: pressKit.location || brandKit.location,
      fullBio: pressKit.fullBio || brandKit.bio,
      bookingEmail: pressKit.bookingEmail || brandKit.bookingEmail,
    }
    if (!kit.displayName?.trim()) {
      notify('Add your name in the press kit details before exporting the PDF.', 'error')
      return
    }
    setIsExporting(true)
    try {
      await downloadPressKitPdf({
        kit,
        role,
        photos: selectedPhotos,
        mixes: featuredMixes,
        verified: isVerified,
        logo: brandKit.logo,
      })
      notify('Press kit PDF downloaded')
    } catch {
      notify('PDF export failed. Try again.', 'error')
    } finally {
      setIsExporting(false)
    }
  }

  const exportPng = async () => {
    if (!cardRef.current) return
    setIsExporting(true)
    try {
      const filename = `${slugify(pressKit.displayName || 'press-kit')}.png`
      await exportCardAsImage(cardRef.current, filename)
      notify('Press kit image downloaded successfully', 'success')
    } catch (error) {
      notify('Failed to export press kit image. Please try again.', 'error')
      console.error('PNG export error:', error)
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Media Kit & Press"
        title="Create Press Kit"
        description={
          isDJ
            ? 'Build your DJ press kit. The preview updates as you type.'
            : 'Build your creator media kit. The preview updates as you type.'
        }
        actions={saveButton}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="flex flex-col gap-6">
          <GlassCard>
            <h3 className="mb-4 text-sm font-semibold text-white">Identity & bio</h3>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <TextField label="Display name" value={pressKit.displayName} onChange={field('displayName')} />
              <TextField label="Location" value={pressKit.location} onChange={field('location')} />
              <TextField label="Tagline" value={pressKit.tagline} onChange={field('tagline')} wide />
              <TextField label="Short bio" value={pressKit.shortBio} onChange={field('shortBio')} rows={2} wide placeholder="One line for listings" />
              <TextField label="Full bio" value={pressKit.fullBio} onChange={field('fullBio')} rows={5} wide />
              <TagEditor
                key={role}
                label={isDJ ? 'Genres' : 'Content niche'}
                placeholder={isDJ ? 'Afro-house, Deep house' : 'Lifestyle, Fashion'}
                initialTags={pressKit.tags[role] ?? []}
                onCommit={setTags}
              />
            </div>
          </GlassCard>

          <GlassCard>
            <h3 className="text-sm font-semibold text-white">{isDJ ? 'Highlights' : 'Audience stats'}</h3>
            <p className="mb-4 text-xs text-zinc-400">
              {isDJ ? 'Key numbers such as gigs booked or venues played.' : 'Campaigns, engagement and brand partnerships.'}
            </p>
            <div className="flex flex-col gap-3">
              {highlights.map((item) => (
                <div key={item.id} className="grid grid-cols-[1fr_7rem_auto] items-center gap-2">
                  <input
                    aria-label="Stat label"
                    value={item.label}
                    onChange={(event) => updateHighlight(item.id, { label: event.target.value })}
                    className={FIELD_INPUT}
                    placeholder="Label"
                  />
                  <input
                    aria-label="Stat value"
                    value={item.value}
                    onChange={(event) => updateHighlight(item.id, { value: event.target.value })}
                    className={FIELD_INPUT}
                    placeholder="Value"
                  />
                  <button
                    type="button"
                    onClick={() => removeHighlight(item.id)}
                    aria-label="Remove stat"
                    className={`${BUTTON_GHOST} px-3`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <div>
                <button type="button" onClick={addHighlight} className={BUTTON_GHOST}>
                  <Plus className="h-4 w-4" />
                  Add stat
                </button>
              </div>
            </div>
          </GlassCard>

          <GlassCard>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-white">Press photos</h3>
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
              <ol className="mb-5 flex flex-col gap-2" aria-label="Photo order in press kit">
                {selectedPhotos.map((photo, index) => (
                  <li
                    key={photo.id}
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-2"
                  >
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
                  open Press Media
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
                      onClick={() => togglePhoto(photo)}
                      aria-pressed={isActive}
                      aria-label={`${isActive ? 'Remove' : 'Add'} ${photo.name}`}
                      className={`relative overflow-hidden rounded-xl border transition ${
                        isActive ? 'border-white' : 'border-white/10 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={photo.dataUrl} alt="" className="aspect-square w-full object-cover" />
                      {isActive && (
                        <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-zinc-950">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </GlassCard>

          <GlassCard>
            <h3 className="mb-4 text-sm font-semibold text-white">Links & booking</h3>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {KIT_LINK_FIELDS.map((link) => (
                <TextField
                  key={link.key}
                  label={
                    <span className="inline-flex items-center gap-2">
                      <SocialPlatformIcon platform={link.key} className="h-3.5 w-3.5 text-zinc-300" />
                      {link.label}
                    </span>
                  }
                  value={pressKit.links[link.key]}
                  onChange={setLink(link.key)}
                  placeholder={link.placeholder}
                />
              ))}
              <TextField
                label={
                  <span className="inline-flex items-center gap-2">
                    <SocialPlatformIcon platform="email" className="h-3.5 w-3.5 text-zinc-300" />
                    Booking email
                  </span>
                }
                type="email"
                value={pressKit.bookingEmail}
                onChange={field('bookingEmail')}
                placeholder="bookings@yourdomain.com"
                wide
              />
            </div>
          </GlassCard>

          <GlassCard>
            <h3 className="mb-4 text-sm font-semibold text-white">PDF & display</h3>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <p className="text-xs uppercase tracking-[0.14em] text-zinc-500">PDF theme</p>
                <Segmented
                  label="PDF theme"
                  options={PRESS_THEMES}
                  value={pressKit.theme}
                  onChange={(theme) => updatePressKit({ theme })}
                />
              </div>
              {isDJ && (
                <button
                  type="button"
                  aria-pressed={pressKit.showFeaturedMixes}
                  onClick={() => updatePressKit({ showFeaturedMixes: !pressKit.showFeaturedMixes })}
                  className={`${BUTTON_GHOST} w-fit`}
                >
                  {pressKit.showFeaturedMixes ? 'Featured mixes shown' : 'Featured mixes hidden'}
                </button>
              )}
            </div>
          </GlassCard>
        </div>

        <div className="flex flex-col gap-4 xl:sticky xl:top-24 xl:self-start">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={copyLink} className={BUTTON_GHOST}>
              <Copy className="h-4 w-4" />
              Copy EPK Link
            </button>
            <a href={publicLink} target="_blank" rel="noreferrer" className={BUTTON_GHOST}>Open Public EPK</a>
            <button type="button" onClick={exportPdf} disabled={isExporting || !pdfEnabled} className={BUTTON_PRIMARY}>
              <Download className="h-4 w-4" />
              {isExporting ? 'Building PDF...' : 'Download press kit PDF'}
            </button>
            <button type="button" onClick={exportPng} disabled={isExporting} className={BUTTON_GHOST}>
              {isExporting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Rendering...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Download press kit image
                </>
              )}
            </button>
          </div>
          <p className="truncate text-xs text-zinc-400">{publicLink}</p>
          {!pdfEnabled && <p className="text-xs text-amber-200">PDF exports are paused by Pianoland.</p>}
          <div ref={cardRef}>
            <EpkPreview
              kit={pressKit}
              role={role}
              photos={selectedPhotos}
              mixes={featuredMixes}
              verified={isVerified}
              logo={brandKit.logo}
            />
          </div>
        </div>
      </div>

      <div className="mt-6 flex justify-end">{saveButton}</div>
    </>
  )
}
