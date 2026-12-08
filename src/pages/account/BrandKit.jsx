import { useState } from 'react'
import ImageDropzone from '../../components/ImageDropzone'
import PageHeader from '../../components/PageHeader'
import SaveChangesButton from '../../components/SaveChangesButton'
import SocialPlatformIcon from '../../components/SocialPlatformIcon'
import TextField from '../../components/TextField'
import { useAccount } from '../../context/AccountContext'
import { useAuth } from '../../context/AuthContext'
import { isUsernameTaken } from '../../lib/auth'
import { useMedia } from '../../context/MediaContext'
import { useSaveAction } from '../../hooks/useSaveAction'
import { CURRENCIES, isValidEmail } from '../../lib/bookings'
import { BUTTON_GHOST } from '../../lib/classes'
import { SOCIAL_LINK_FIELDS, normalizeSlug } from '../../lib/brandKit'
import { ACCOUNT_TYPE_LABELS } from '../../lib/accountLabels'

const LOGO_OPTIONS = { maxDimension: 480, outputType: 'image/png' }

export default function BrandKit() {
  const { brandKit, updateBrandKit, accountType } = useAccount()
  const { pressKit, updatePressKit, saveMedia } = useMedia()
  const { users, currentUser } = useAuth()
  const [draft, setDraft] = useState(brandKit)

  const isDirty = JSON.stringify(draft) !== JSON.stringify(brandKit)
  const slug = normalizeSlug(draft.username)
  const cardUrl = `${window.location.origin}/card/${slug || 'your-name'}`

  const setField = (key) => (event) => setDraft((current) => ({ ...current, [key]: event.target.value }))
  const setLink = (key) => (event) =>
    setDraft((current) => ({ ...current, links: { ...current.links, [key]: event.target.value } }))

  const save = async () => {
    if (!draft.displayName.trim()) return { ok: false, error: 'Add a display name before saving.' }
    if (!slug) return { ok: false, error: 'Add a username for your card link.' }
    if (isUsernameTaken(users, slug, currentUser?.id)) {
      return { ok: false, error: 'That username is already taken. Choose another card link.' }
    }
    if (draft.bookingEmail.trim() && !isValidEmail(draft.bookingEmail.trim())) {
      return { ok: false, error: 'Enter a valid booking email.' }
    }

    const next = {
      ...draft,
      displayName: draft.displayName.trim(),
      username: slug,
      tagline: draft.tagline.trim(),
      location: draft.location.trim(),
      bookingEmail: draft.bookingEmail.trim(),
      phone: draft.phone.trim(),
    }
    const brandResult = await updateBrandKit(next)
    if (!brandResult.ok) return brandResult

    updatePressKit({
      displayName: next.displayName,
      tagline: next.tagline,
      location: next.location,
      bookingEmail: next.bookingEmail,
      links: { ...pressKit.links, ...next.links },
    })
    const mediaResult = await saveMedia()
    if (!mediaResult.ok) return mediaResult

    // Uploaded images are swapped for their stored URLs, so the draft matches what was saved.
    setDraft({ ...next, ...brandResult.urls })
    return { ok: true }
  }

  const brandKitSave = useSaveAction(save, isDirty)
  const saveButton = <SaveChangesButton status={brandKitSave.status} dirty={isDirty} onClick={brandKitSave.run} />

  return (
    <>
      <PageHeader
        eyebrow="Account & Settings"
        title="Brand Kit Upload"
        description="Your identity, card details and links. Saving updates the sidebar, overview, My Card and Media Kit."
        actions={
          <>
            <button type="button" onClick={() => setDraft(brandKit)} disabled={!isDirty} className={BUTTON_GHOST}>
              Discard changes
            </button>
            {saveButton}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="flex flex-col gap-6">
          <section className="glass flex flex-col gap-6 rounded-2xl p-6">
            <h2 className="text-sm font-semibold text-white">Visual Assets</h2>
            <p className="-mt-4 text-xs text-zinc-500">Profile picture and cover photo are managed in My Card.</p>
            <ImageDropzone
              label="Official logo"
              hint="PNG, JPEG, WebP or SVG (SVG up to 300 KB)."
              value={draft.logo}
              onChange={(logo) => setDraft((current) => ({ ...current, logo }))}
              options={LOGO_OPTIONS}
            />
          </section>

          <section className="glass flex flex-col gap-5 rounded-2xl p-6">
            <h2 className="text-sm font-semibold text-white">Social & Platform Links</h2>
            {SOCIAL_LINK_FIELDS.map((field) => (
              <label key={field.key} className="flex flex-col gap-1.5">
                <span className="flex items-center gap-2 text-xs tracking-wide text-zinc-400 uppercase">
                  <SocialPlatformIcon platform={field.key} className="h-3.5 w-3.5 text-white" />
                  {field.label}
                </span>
                <input
                  value={draft.links[field.key] ?? ''}
                  onChange={setLink(field.key)}
                  placeholder={field.placeholder}
                  className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
                />
              </label>
            ))}
          </section>
        </div>

        <section className="glass flex flex-col gap-5 self-start rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-white">Site Identity & Contact</h2>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs tracking-wide text-zinc-400 uppercase">Account Type</span>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-white">{ACCOUNT_TYPE_LABELS[accountType]}</span>
                <span className="inline-block rounded-full bg-accent/20 px-2.5 py-0.5 text-[10px] font-semibold text-accent">LOCKED</span>
              </div>
              <p className="mt-2 text-xs text-zinc-500">Single-role account — locked to your registered creator type. Cannot be changed.</p>
            </div>
          </div>

          <TextField label="Display name" value={draft.displayName} onChange={setField('displayName')} />
          <div className="flex flex-col gap-1.5">
            <TextField label="Username / card slug" value={draft.username} onChange={setField('username')} />
            <p className="truncate font-mono text-xs text-zinc-500">Live URL: {cardUrl}</p>
          </div>
          <TextField label="Tagline" value={draft.tagline} onChange={setField('tagline')} wide />
          <TextField label="Bio" value={draft.bio} onChange={setField('bio')} rows={3} wide />
          <TextField label="Location" value={draft.location} onChange={setField('location')} />
          <TextField
            label="Booking email"
            type="email"
            value={draft.bookingEmail}
            onChange={setField('bookingEmail')}
            placeholder="Receives My Card booking enquiries"
          />
          <TextField label="Phone / WhatsApp" value={draft.phone} onChange={setField('phone')} />
          <TextField
            label="Default currency"
            value={draft.defaultCurrency}
            onChange={setField('defaultCurrency')}
            options={CURRENCIES}
          />
        </section>
      </div>

      <div className="mt-6 flex justify-end">{saveButton}</div>
    </>
  )
}
