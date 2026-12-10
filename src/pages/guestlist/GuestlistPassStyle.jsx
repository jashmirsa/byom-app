import { useEffect, useMemo, useState } from 'react'
import { Palette, Save } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import GuestlistPass, { FitPassPreview, buildPassQr } from '../../components/guestlist/GuestlistPass'
import { useAuth } from '../../context/AuthContext'
import { useAccount } from '../../context/AccountContext'
import { useBooking } from '../../context/BookingContext'
import { useAppConfig } from '../../context/AppConfigContext'
import { PASS_FOOTER_NOTE_MAX, PASS_HEADER_LABEL_MAX } from '../../lib/appConfig'
import { fetchGuestlistTemplate, resolvePassStyle, saveGuestlistPassOverride, selectableGigs, toEventInfo } from '../../lib/guestlist'
import { PASS_THEMES } from '../../lib/passThemes'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../../lib/classes'

const SAMPLE_CODE = 'PREVIEW0001'
const SAMPLE_EVENT = { title: 'Your event', venue: 'Venue', date: '', timeRange: '23:00 – 00:30' }

export default function GuestlistPassStyle() {
  const { currentUser } = useAuth()
  const { brandKit } = useAccount()
  const { gigs } = useBooking()
  const { guestlistPassDefaults } = useAppConfig()

  const [template, setTemplate] = useState(null)
  const [loadError, setLoadError] = useState('')

  const userId = currentUser?.id

  useEffect(() => {
    if (!userId) return
    let active = true
    fetchGuestlistTemplate(userId)
      .then((tpl) => active && setTemplate(tpl))
      .catch((error) => active && setLoadError(error.message))
    return () => {
      active = false
    }
  }, [userId])

  // The live preview uses the nearest upcoming gig so the header shows real event details.
  const gig = useMemo(() => selectableGigs(gigs)[0] ?? null, [gigs])
  const event = gig ? toEventInfo(gig) : null
  const artist = {
    name: brandKit?.displayName || 'Your Name',
    logoSrc: brandKit?.logo || brandKit?.profilePicture || '',
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Guestlist"
        title="Pass Style & Details"
        description="Choose the finish and header or footer text for every guest pass you preview, export or send."
      />

      {loadError && (
        <p role="status" className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">
          {loadError}
        </p>
      )}

      {template ? (
        <PassStyleCard
          userId={userId}
          artist={artist}
          event={event}
          defaults={guestlistPassDefaults}
          override={template.passOverride}
          onSaved={(override) => setTemplate((current) => ({ ...current, passOverride: override }))}
        />
      ) : (
        !loadError && <p className="text-sm text-zinc-400">Loading pass style…</p>
      )}
    </div>
  )
}

// Initial values are read once on mount. The parent renders this only after the template has loaded.
function PassStyleCard({ userId, artist, event, defaults, override, onSaved }) {
  const [draft, setDraft] = useState(() => resolvePassStyle(override, defaults))
  const [previewQr, setPreviewQr] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    let active = true
    buildPassQr(SAMPLE_CODE)
      .then((src) => active && setPreviewQr(src))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  async function save(next) {
    setSaving(true)
    setMessage(null)
    try {
      await saveGuestlistPassOverride(userId, next)
      onSaved(next)
      setDraft(resolvePassStyle(next, defaults))
      setMessage({ tone: 'success', text: next.theme ? 'Pass style saved.' : 'Using the admin default pass style.' })
    } catch (error) {
      setMessage({ tone: 'error', text: error.message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="grid gap-6 rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl sm:p-6 lg:grid-cols-[minmax(0,1fr)_25rem]">
      <div className="min-w-0 space-y-5">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-white">
            <Palette className="h-5 w-5 text-zinc-300" strokeWidth={1.75} aria-hidden="true" />
            Pass style & details
          </h2>
          <p className="mt-1 text-sm text-zinc-400">Applies to every pass you preview, export or send from the Guestlist pages.</p>
        </div>

        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">Finish</span>
          <div role="radiogroup" aria-label="Pass finish" className="mt-2 flex flex-wrap gap-2">
            {PASS_THEMES.map((theme) => {
              const selected = draft.theme === theme.id
              return (
                <button
                  key={theme.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setDraft((current) => ({ ...current, theme: theme.id }))}
                  className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                    selected ? 'border-white/60 bg-white text-zinc-950' : 'border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  {theme.label}
                </button>
              )
            })}
          </div>
        </div>

        <Field label="Header label">
          <input
            className={FIELD_INPUT}
            maxLength={PASS_HEADER_LABEL_MAX}
            value={draft.headerLabel}
            onChange={(change) => setDraft((current) => ({ ...current, headerLabel: change.target.value }))}
            placeholder="e.g. VIP ACCESS"
          />
        </Field>
        <Field label="Footer / security note">
          <textarea
            rows={3}
            maxLength={PASS_FOOTER_NOTE_MAX}
            className={`${FIELD_INPUT} resize-y`}
            value={draft.footerNote}
            onChange={(change) => setDraft((current) => ({ ...current, footerNote: change.target.value }))}
            placeholder="Leave blank to hide the note"
          />
        </Field>

        {message && (
          <p
            role="status"
            className={`rounded-xl border px-4 py-3 text-sm ${
              message.tone === 'error'
                ? 'border-rose-400/30 bg-rose-400/10 text-rose-200'
                : 'border-emerald-300/30 bg-emerald-300/10 text-emerald-200'
            }`}
          >
            {message.text}
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => save({ theme: draft.theme, headerLabel: draft.headerLabel, footerNote: draft.footerNote })}
            className={BUTTON_PRIMARY}
          >
            <Save className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            {saving ? 'Saving…' : 'Save pass style'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => save({ theme: null, headerLabel: null, footerNote: null })}
            className={BUTTON_GHOST}
          >
            Use admin default
          </button>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">Live preview</p>
        <div className="max-w-full">
          <FitPassPreview>
            <GuestlistPass
              event={event ?? SAMPLE_EVENT}
              artist={artist}
              guest={{ name: 'Sample Guest', plusOnes: 1, tier: 'VIP', code: SAMPLE_CODE, serial: '001' }}
              qrSrc={previewQr}
              style={draft}
            />
          </FitPassPreview>
        </div>
      </div>
    </section>
  )
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">{label}</span>
      <div className="mt-2">{children}</div>
    </label>
  )
}
