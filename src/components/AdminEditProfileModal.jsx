import { useState } from 'react'
import { Camera } from 'lucide-react'
import Modal from './Modal'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { STATUSES, isUsernameTaken } from '../lib/auth'
import { SOCIAL_LINK_FIELDS, normalizeSlug } from '../lib/brandKit'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../lib/classes'
import { supabase } from '../lib/supabase'
import { userToProfile } from '../lib/profiles'
import { uploadMediaFile } from '../lib/storage'
import { logError } from '../lib/sync'

const ACCOUNT_TYPES = [
  { value: 'dj', label: 'Artist / DJ' },
  { value: 'influencer', label: 'Creator / Influencer' },
]

const STATUS_OPTIONS = [
  { value: STATUSES.APPROVED, label: 'Approved' },
  { value: STATUSES.PENDING, label: 'Pending' },
  { value: STATUSES.SUSPENDED, label: 'Suspended' },
]

// Admin-only editor for another user's profile. Writes the profiles row directly, then syncs local state.
export default function AdminEditProfileModal({ user, onClose }) {
  const { users, updateUser } = useAuth()
  const { notify } = useToast()
  const kit = user.brandKit ?? {}
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState('')
  const [draft, setDraft] = useState(() => ({
    displayName: kit.displayName ?? '',
    username: kit.username ?? '',
    accountType: user.accountType ?? 'dj',
    tagline: kit.tagline ?? '',
    bio: kit.bio ?? '',
    location: kit.location ?? '',
    country: kit.country ?? '',
    genres: (kit.genres ?? []).join(', '),
    bookingEmail: kit.bookingEmail ?? '',
    phone: kit.phone ?? '',
    defaultCurrency: kit.defaultCurrency ?? 'ZAR',
    profilePicture: kit.profilePicture ?? '',
    coverPhoto: kit.coverPhoto ?? '',
    links: { ...(kit.links ?? {}) },
    status: user.status ?? STATUSES.PENDING,
    isVerified: Boolean(user.isVerified),
    showRateCard: user.cardVisibility?.rateCardDownload !== false,
    showPressKitPdf: Boolean(user.showPressKitPdf),
  }))

  const patch = (changes) => setDraft((current) => ({ ...current, ...changes }))
  const patchLink = (key, value) => setDraft((current) => ({ ...current, links: { ...current.links, [key]: value } }))

  const handleImage = async (event, kind) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploading(kind)
    try {
      const isAvatar = kind === 'profilePicture'
      const url = await uploadMediaFile(file, `${user.id}/${isAvatar ? 'avatar' : 'cover'}.jpg`, {
        maxDimension: isAvatar ? 400 : 1400,
      })
      patch({ [kind]: url })
    } catch (error) {
      logError('admin upload profile image', error)
      notify('Image upload failed', 'error')
    } finally {
      setUploading('')
    }
  }

  const handleSave = async () => {
    const displayName = draft.displayName.trim()
    const username = normalizeSlug(draft.username || displayName)
    if (!displayName) return notify('Enter a display name', 'error')
    if (!username) return notify('Choose a username with letters or numbers', 'error')
    if (isUsernameTaken(users, username, user.id)) return notify('That username is already taken', 'error')

    const genres = draft.genres
      .split(',')
      .map((genre) => genre.trim())
      .filter(Boolean)
      .slice(0, 12)

    const nextBrandKit = {
      ...kit,
      displayName,
      username,
      tagline: draft.tagline.trim(),
      bio: draft.bio.trim(),
      location: draft.location.trim(),
      country: draft.country.trim(),
      genres,
      bookingEmail: draft.bookingEmail.trim(),
      phone: draft.phone.trim(),
      defaultCurrency: draft.defaultCurrency,
      profilePicture: draft.profilePicture,
      coverPhoto: draft.coverPhoto,
      links: draft.links,
    }
    const nextCardVisibility = { ...user.cardVisibility, rateCardDownload: draft.showRateCard }
    const nextUser = {
      ...user,
      accountType: draft.accountType,
      status: draft.status,
      isVerified: draft.isVerified,
      brandKit: nextBrandKit,
      cardVisibility: nextCardVisibility,
      showPressKitPdf: draft.showPressKitPdf,
    }

    setSaving(true)
    const { error } = await supabase.from('profiles').update(userToProfile(nextUser)).eq('id', user.id)
    setSaving(false)
    if (error) {
      logError('admin save profile', error)
      notify(`Could not save profile: ${error.message}`, 'error')
      return
    }
    updateUser(user.id, () => ({
      accountType: nextUser.accountType,
      status: nextUser.status,
      isVerified: nextUser.isVerified,
      brandKit: nextBrandKit,
      cardVisibility: nextCardVisibility,
      showPressKitPdf: nextUser.showPressKitPdf,
    }))
    notify(`${displayName}'s profile saved`, 'success')
    onClose()
  }

  return (
    <Modal title={`Edit profile: ${kit.displayName || user.email}`} onClose={onClose} widthClass="max-w-3xl">
      <div className="flex flex-col gap-6">
        <div className="relative h-32 overflow-hidden rounded-xl border border-white/10 bg-white/5">
          {draft.coverPhoto && <img src={draft.coverPhoto} alt="" className="h-full w-full object-cover" />}
          <label className="absolute right-3 bottom-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-black/50 px-3 py-1.5 text-xs text-white backdrop-blur">
            <Camera className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            {uploading === 'coverPhoto' ? 'Uploading...' : 'Replace cover'}
            <input type="file" accept="image/*" className="sr-only" disabled={Boolean(uploading)} onChange={(event) => handleImage(event, 'coverPhoto')} />
          </label>
          <label className="absolute bottom-3 left-3 flex cursor-pointer items-center gap-3">
            <span className="relative h-16 w-16 overflow-hidden rounded-full border-2 border-white/30 bg-zinc-900">
              {draft.profilePicture ? (
                <img src={draft.profilePicture} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-lg text-zinc-500">{(draft.displayName || '?').charAt(0)}</span>
              )}
            </span>
            <span className="rounded-full border border-white/20 bg-black/50 px-3 py-1.5 text-xs text-white backdrop-blur">
              {uploading === 'profilePicture' ? 'Uploading...' : 'Replace photo'}
            </span>
            <input type="file" accept="image/*" className="sr-only" disabled={Boolean(uploading)} onChange={(event) => handleImage(event, 'profilePicture')} />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Display name">
            <input className={FIELD_INPUT} value={draft.displayName} onChange={(event) => patch({ displayName: event.target.value })} maxLength={60} />
          </Field>
          <Field label="Username" hint="Used in the public card link.">
            <input className={FIELD_INPUT} value={draft.username} onChange={(event) => patch({ username: event.target.value })} maxLength={40} />
          </Field>
          <Field label="Account type">
            <select className={FIELD_INPUT} value={draft.accountType} onChange={(event) => patch({ accountType: event.target.value })}>
              {ACCOUNT_TYPES.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Status">
            <select className={FIELD_INPUT} value={draft.status} onChange={(event) => patch({ status: event.target.value })}>
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Tagline" className="md:col-span-2">
            <input className={FIELD_INPUT} value={draft.tagline} onChange={(event) => patch({ tagline: event.target.value })} maxLength={80} />
          </Field>
          <Field label="Bio" className="md:col-span-2">
            <textarea className={`${FIELD_INPUT} min-h-24`} value={draft.bio} onChange={(event) => patch({ bio: event.target.value })} maxLength={600} />
          </Field>
          <Field label="City">
            <input className={FIELD_INPUT} value={draft.location} onChange={(event) => patch({ location: event.target.value })} />
          </Field>
          <Field label="Country">
            <input className={FIELD_INPUT} value={draft.country} onChange={(event) => patch({ country: event.target.value })} />
          </Field>
          <Field label="Genres" hint="Comma separated, up to 12." className="md:col-span-2">
            <input className={FIELD_INPUT} value={draft.genres} onChange={(event) => patch({ genres: event.target.value })} placeholder="Afro House, Melodic Techno" />
          </Field>
          <Field label="Booking email">
            <input type="email" className={FIELD_INPUT} value={draft.bookingEmail} onChange={(event) => patch({ bookingEmail: event.target.value })} />
          </Field>
          <Field label="Phone">
            <input className={FIELD_INPUT} value={draft.phone} onChange={(event) => patch({ phone: event.target.value })} />
          </Field>
        </div>

        <div>
          <p className="mb-2 text-xs tracking-wide text-zinc-400 uppercase">Social links</p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {SOCIAL_LINK_FIELDS.map((field) => (
              <Field key={field.key} label={field.label}>
                <input
                  className={FIELD_INPUT}
                  value={draft.links[field.key] ?? ''}
                  placeholder={field.placeholder}
                  onChange={(event) => patchLink(field.key, event.target.value)}
                />
              </Field>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs tracking-wide text-zinc-400 uppercase">Card buttons</p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <ToggleField
              label="Show Rate Card button"
              checked={draft.showRateCard}
              onChange={(value) => patch({ showRateCard: value })}
            />
            <ToggleField
              label="Show Press Kit PDF button"
              checked={draft.showPressKitPdf}
              onChange={(value) => patch({ showPressKitPdf: value })}
            />
          </div>
        </div>

        <label className="flex items-center gap-3 text-sm text-zinc-200">
          <input type="checkbox" checked={draft.isVerified} onChange={(event) => patch({ isVerified: event.target.checked })} className="h-4 w-4 accent-[var(--byom-accent)]" />
          Verified badge
        </label>

        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} className={BUTTON_GHOST}>
            Cancel
          </button>
          <button type="button" onClick={handleSave} disabled={saving || Boolean(uploading)} className={BUTTON_PRIMARY}>
            {saving ? 'Saving...' : 'Save User Profile'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

function ToggleField({ label, checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-left text-sm text-zinc-200 transition hover:bg-white/[0.06]"
    >
      <span>{label}</span>
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${checked ? 'bg-white' : 'bg-white/15'}`} aria-hidden="true">
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-zinc-950 transition ${checked ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
    </button>
  )
}

function Field({ label, hint, className = '', children }) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-xs text-zinc-300">{label}</span>
      {children}
      {hint && <span className="text-[11px] text-zinc-500">{hint}</span>}
    </label>
  )
}
