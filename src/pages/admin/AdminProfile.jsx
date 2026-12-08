import { ExternalLink, Save } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import CardProfile from '../../components/CardProfile'
import GlassCard from '../../components/GlassCard'
import ImageDropzone from '../../components/ImageDropzone'
import PageHeader from '../../components/PageHeader'
import TextField from '../../components/TextField'
import VerifiedBadge from '../../components/VerifiedBadge'
import { useAdmin } from '../../context/AdminContext'
import { useAdminProfile } from '../../context/AdminProfileContext'
import { useToast } from '../../context/ToastContext'
import { ADMIN_CARD_SECTIONS, toAdminCardOwner, toPublicAdminCard } from '../../lib/adminCard'
import { COVER_OPTIONS, PROFILE_OPTIONS } from '../../lib/brandAssets'
import { SOCIAL_LINK_FIELDS, normalizeSlug } from '../../lib/brandKit'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'

function ToggleRow({ label, checked, onChange }) {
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

// One page for the admin identity and the public card. Saving writes app_settings.admin_profile and the public card together.
export default function AdminProfile() {
  const { profile, saveAdminProfile } = useAdminProfile()
  const { publishAdminCard } = useAdmin()
  const { notify } = useToast()
  // Null until the first edit, so the form follows the saved profile while it loads.
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)
  const form = draft ?? profile

  const update = (patch) => setDraft({ ...form, ...patch })
  const field = (key) => (event) => update({ [key]: event.target.value })
  const setLink = (key) => (event) => update({ links: { ...form.links, [key]: event.target.value } })
  // Normalise only on blur so typing spaces or capitals is not stripped mid-entry.
  const commitSlug = () => update({ username: normalizeSlug(form.username) || 'byom' })

  const previewCard = toPublicAdminCard(form)
  const publicPath = `/card/${previewCard.slug}`

  const handleSave = async () => {
    setSaving(true)
    const saved = await saveAdminProfile(form)
    if (!saved.ok) {
      setSaving(false)
      notify(saved.error, 'error')
      return
    }
    const published = await publishAdminCard(toPublicAdminCard(saved.profile))
    setSaving(false)
    if (!published.ok) {
      notify('Profile saved, but the public card did not update. Try saving again.', 'error')
      return
    }
    setDraft(null)
    notify('Admin profile saved')
  }

  return (
    <>
      <PageHeader
        eyebrow="Admin Studio"
        title="Admin Profile"
        description="Your identity and the official B.Y.O.M card. One save updates Admin Home, the sidebar and the public card."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to={publicPath} target="_blank" rel="noreferrer" className={BUTTON_GHOST}>
              <ExternalLink className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Open public card
            </Link>
            <button type="button" onClick={handleSave} disabled={saving} className={BUTTON_PRIMARY}>
              <Save className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="flex flex-col gap-6">
          <GlassCard>
            <h3 className="mb-4 text-sm font-semibold text-white">Photos</h3>
            <div className="flex flex-col gap-5">
              <ImageDropzone
                label="Profile picture"
                hint="Square, 400 px recommended"
                value={form.avatarUrl}
                options={PROFILE_OPTIONS}
                previewClassName="h-28 w-28 rounded-full object-cover"
                onChange={(avatarUrl) => update({ avatarUrl })}
              />
              <ImageDropzone
                label="Cover photo"
                hint="Wide, 1400 px recommended"
                value={form.coverUrl}
                options={COVER_OPTIONS}
                previewClassName="w-full aspect-[16/5] rounded-xl object-cover"
                onChange={(coverUrl) => update({ coverUrl })}
              />
            </div>
          </GlassCard>

          <GlassCard>
            <h3 className="mb-4 text-sm font-semibold text-white">Identity</h3>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <TextField label="Display name" value={form.displayName} onChange={field('displayName')} placeholder="Admin" />
              <TextField label="Role subtitle" value={form.roleLabel} onChange={field('roleLabel')} placeholder="Platform Administrator" />
              <div onBlur={commitSlug}>
                <TextField label="Username / public card slug" value={form.username} onChange={field('username')} />
              </div>
              <TextField label="Location" value={form.location} onChange={field('location')} />
              <TextField label="Tagline" value={form.tagline} onChange={field('tagline')} wide />
              <TextField label="Bio" value={form.bio} onChange={field('bio')} rows={3} wide />
              <TextField label="Contact / support email" type="email" value={form.email} onChange={field('email')} wide />
            </div>
          </GlassCard>

          <GlassCard>
            <h3 className="mb-4 text-sm font-semibold text-white">Social & website links</h3>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {SOCIAL_LINK_FIELDS.map((link) => (
                <TextField
                  key={link.key}
                  label={link.label}
                  value={form.links[link.key]}
                  placeholder={link.placeholder}
                  onChange={setLink(link.key)}
                />
              ))}
            </div>
          </GlassCard>

          <GlassCard>
            <h3 className="mb-4 text-sm font-semibold text-white">Public card settings</h3>
            <div className="flex flex-col gap-3">
              <ToggleRow label="Show public card" checked={form.cardVisible} onChange={(cardVisible) => update({ cardVisible })} />
              <ToggleRow
                label={
                  <span className="flex items-center gap-2">
                    Blue verified badge <VerifiedBadge className="h-4 w-4" />
                  </span>
                }
                checked={form.verified}
                onChange={(verified) => update({ verified })}
              />
              {Object.entries(ADMIN_CARD_SECTIONS).map(([key, label]) => (
                <ToggleRow
                  key={key}
                  label={label}
                  checked={form.sections[key]}
                  onChange={(value) => update({ sections: { ...form.sections, [key]: value } })}
                />
              ))}
            </div>
          </GlassCard>
        </div>

        <div className="flex flex-col gap-4 xl:sticky xl:top-6 xl:self-start">
          <h3 className="text-sm font-semibold text-white">Live preview</h3>
          {!form.cardVisible && (
            <p className="text-xs text-amber-300">The public card is hidden. Only you can see this preview.</p>
          )}
          <CardProfile
            owner={toAdminCardOwner(previewCard)}
            upcomingCount={0}
            featuredMixes={[]}
            pressWebsite=""
            roleLabel="Official"
          />
          <p className="text-xs text-zinc-500">
            Public URL: <span className="text-zinc-300">{publicPath}</span>
          </p>
        </div>
      </div>
    </>
  )
}
