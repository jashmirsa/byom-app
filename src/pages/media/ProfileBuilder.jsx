import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Copy, Download, ExternalLink } from 'lucide-react'
import EpkPreview from '../../components/EpkPreview'
import GlassCard from '../../components/GlassCard'
import PageHeader from '../../components/PageHeader'
import SaveChangesButton from '../../components/SaveChangesButton'
import SetupProgressBanner from '../../components/SetupProgressBanner'
import IdentitySection from '../../components/builder/IdentitySection'
import VisualsSection from '../../components/builder/VisualsSection'
import LinksSection from '../../components/builder/LinksSection'
import EpkSection from '../../components/builder/EpkSection'
import { useAccount } from '../../context/AccountContext'
import { useAdmin } from '../../context/AdminContext'
import { useAuth } from '../../context/AuthContext'
import { useMedia } from '../../context/MediaContext'
import { useToast } from '../../context/ToastContext'
import { useSaveAction } from '../../hooks/useSaveAction'
import { useSyncedDraft } from '../../hooks/useSyncedDraft'
import { copyText } from '../../lib/clipboard'
import { CARD_VISIBILITY_LABELS, normalizeSlug } from '../../lib/brandKit'
import { isValidEmail } from '../../lib/bookings'
import { isUsernameTaken } from '../../lib/auth'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'
import { slugify } from '../../lib/media'
import { downloadPressKitPdf } from '../../lib/pressKitPdf'
import { exportCardAsImage } from '../../lib/exportCardAsImage'
import { toIdentityDraft, withPressKitFallback } from '../../lib/profileBuilder'

// One source of truth: profile, card, brand assets and press kit. A single save writes all of them.
export default function ProfileBuilder() {
  const [searchParams] = useSearchParams()
  const section = searchParams.get('section')
  const from = searchParams.get('from')

  const { currentUser, users } = useAuth()
  const { isDJ, isVerified, brandKit, updateBrandKit, cardVisibility, updateCardVisibility, saveAccount } = useAccount()
  const { settings } = useAdmin()
  const pdfEnabled = settings.toggles.pdfExports
  const { pressMedia, pressKit, youtubeMixes, updatePressKit, saveMedia, mediaDirty } = useMedia()
  const { notify } = useToast()
  const [isExporting, setIsExporting] = useState(false)
  const cardRef = useRef(null)

  const role = isDJ ? 'dj' : 'influencer'

  // Identity draft. Blank profile fields are filled from the press kit so older details are migrated on the next save.
  const savedIdentity = useMemo(() => toIdentityDraft(brandKit), [brandKit])
  const seededIdentity = useMemo(() => withPressKitFallback(savedIdentity, pressKit, role), [savedIdentity, pressKit, role])
  const [identity, setIdentity] = useSyncedDraft(seededIdentity)
  const identityDirty = JSON.stringify(identity) !== JSON.stringify(savedIdentity)

  // Public card section visibility.
  const [visibilityDraft, setVisibilityDraft] = useSyncedDraft(cardVisibility)
  const visibilityDirty = Object.keys(CARD_VISIBILITY_LABELS).some((key) => visibilityDraft[key] !== cardVisibility[key])

  const isDirty = identityDirty || visibilityDirty || mediaDirty

  const save = async () => {
    const displayName = identity.displayName.trim()
    if (!displayName) return { ok: false, error: 'Add a display name before saving.' }
    const slug = normalizeSlug(identity.username)
    if (!slug) return { ok: false, error: 'Add a username for your card link.' }
    if (isUsernameTaken(users, slug, currentUser?.id)) {
      return { ok: false, error: 'That username is already taken. Choose another card link.' }
    }
    const bookingEmail = identity.bookingEmail.trim()
    if (bookingEmail && !isValidEmail(bookingEmail)) return { ok: false, error: 'Enter a valid booking email.' }

    const next = {
      ...identity,
      displayName,
      username: slug,
      tagline: identity.tagline.trim(),
      location: identity.location.trim(),
      bookingEmail,
      phone: identity.phone.trim(),
    }

    // 1. Profile (card, sidebar, invoices read from here).
    const brandResult = await updateBrandKit(next)
    if (!brandResult.ok) return brandResult

    // 2. Press kit mirror, so the EPK and PDF show the same identity.
    updatePressKit({
      displayName: next.displayName,
      tagline: next.tagline,
      location: next.location,
      bookingEmail: next.bookingEmail,
      fullBio: next.bio,
      links: { ...pressKit.links, ...next.links },
      tags: { ...pressKit.tags, [role]: next.genres },
    })

    // 3. Card section visibility, saved with the account.
    if (visibilityDirty) {
      for (const key of Object.keys(CARD_VISIBILITY_LABELS)) {
        if (visibilityDraft[key] !== cardVisibility[key]) updateCardVisibility(key, visibilityDraft[key])
      }
      const accountResult = await saveAccount()
      if (!accountResult.ok) return accountResult
    }

    // 4. Press kit and photo selection.
    const mediaResult = await saveMedia()
    if (!mediaResult.ok) return mediaResult

    setIdentity(next)
    return { ok: true }
  }

  const builderSave = useSaveAction(save, isDirty)
  const saveButton = <SaveChangesButton status={builderSave.status} dirty={isDirty} onClick={builderSave.run} />

  // Scroll to the section named in ?section= and focus its first field.
  useEffect(() => {
    if (!section) return
    const target = document.getElementById(`builder-${section}`)
    if (!target) return
    target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    target.querySelector('input:not([type="file"]), textarea')?.focus({ preventScroll: true })
  }, [section])

  // Preview and exports use the draft, so they update as you type.
  const selectedIds = pressKit.selectedImageIds
  const selectedPhotos = selectedIds.map((id) => pressMedia.find((photo) => photo.id === id)).filter(Boolean)
  const featuredMixes = isDJ && pressKit.showFeaturedMixes ? youtubeMixes.filter((mix) => mix.featured) : []
  const previewKit = {
    ...pressKit,
    displayName: identity.displayName,
    tagline: identity.tagline,
    location: identity.location,
    bookingEmail: identity.bookingEmail,
    fullBio: identity.bio,
    links: { ...pressKit.links, ...identity.links },
    tags: { ...pressKit.tags, [role]: identity.genres },
  }

  const liveSlug = normalizeSlug(identity.username)
  const cardLink = liveSlug ? `${window.location.origin}/card/${liveSlug}` : ''
  const epkLink = liveSlug ? `${window.location.origin}/epk/${liveSlug}` : ''

  const copyLink = async (value, label) => {
    const ok = await copyText(value)
    notify(ok ? `${label} copied` : 'Could not copy the link', ok ? 'success' : 'error')
  }

  const exportPdf = async () => {
    if (!pdfEnabled) return
    if (!previewKit.displayName?.trim()) {
      notify('Add your name in the identity section before exporting the PDF.', 'error')
      return
    }
    setIsExporting(true)
    try {
      await downloadPressKitPdf({
        kit: previewKit,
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
      await exportCardAsImage(cardRef.current, `${slugify(previewKit.displayName || 'press-kit')}.png`)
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
        eyebrow="Profile & Press Kit"
        title="Profile, Card & EPK Builder"
        description="One place for your profile, public card, brand assets and press kit. One save updates all of them."
        actions={
          <>
            {from === 'card-snapshot' && (
              <Link to="/overview/card-snapshot" className={BUTTON_GHOST}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to My Card
              </Link>
            )}
            {saveButton}
          </>
        }
      />

      <div className="mb-6">
        <SetupProgressBanner brandKit={brandKit} pressKit={pressKit} compact />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="flex flex-col gap-6">
          <VisualsSection />
          <IdentitySection draft={identity} setDraft={setIdentity} />
          <LinksSection draft={identity} setDraft={setIdentity} />
        </div>

        <div className="flex flex-col gap-4 xl:sticky xl:top-24 xl:self-start">
          <GlassCard>
            <p className="mb-3 text-xs tracking-wide text-zinc-400 uppercase">Share & export</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => copyLink(cardLink, 'Card link')} disabled={!liveSlug} className={BUTTON_GHOST}>
                <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Copy Card Link
              </button>
              <button type="button" onClick={() => copyLink(epkLink, 'EPK link')} disabled={!liveSlug} className={BUTTON_GHOST}>
                <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Copy EPK Link
              </button>
              {liveSlug && (
                <a href={epkLink} target="_blank" rel="noreferrer" className={BUTTON_GHOST}>
                  <ExternalLink className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  Open Public EPK
                </a>
              )}
            </div>
            <p className="mt-3 truncate text-xs text-zinc-500">
              {liveSlug ? epkLink : 'Set a username in the identity section to get your public links.'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={exportPdf} disabled={isExporting || !pdfEnabled} className={BUTTON_PRIMARY}>
                <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                {isExporting ? 'Building PDF...' : 'Download press kit PDF'}
              </button>
              <button type="button" onClick={exportPng} disabled={isExporting} className={BUTTON_GHOST}>
                <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Download press kit image
              </button>
            </div>
            {!pdfEnabled && <p className="mt-3 text-xs text-amber-200">PDF exports are paused by Pianoland.</p>}
          </GlassCard>

          <div ref={cardRef}>
            <EpkPreview
              kit={previewKit}
              role={role}
              photos={selectedPhotos}
              mixes={featuredMixes}
              verified={isVerified}
              logo={brandKit.logo}
            />
          </div>
        </div>
      </div>

      <div className="mt-6">
        <EpkSection visibilityDraft={visibilityDraft} setVisibilityDraft={setVisibilityDraft} />
      </div>

      <div className="sticky bottom-4 z-10 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3 glass">
        <p className="text-xs text-zinc-400">
          {isDirty ? 'Unsaved changes across profile, card and press kit.' : 'All changes saved.'}
        </p>
        {saveButton}
      </div>
    </>
  )
}
