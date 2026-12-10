import { useEffect, useMemo, useState } from 'react'
import { Download, Eye, FileText, ImagePlus, Mail, Palette, Save, Ticket, UserPlus, X } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import Modal from '../../components/Modal'
import DeleteButton from '../../components/DeleteButton'
import GuestlistPass, {
  FitPassPreview,
  buildPassQr,
  captureGuestPass,
  downloadPassPdf,
  downloadPassPng,
  passFileName,
} from '../../components/guestlist/GuestlistPass'
import { useAuth } from '../../context/AuthContext'
import { useAccount } from '../../context/AccountContext'
import { useBooking } from '../../context/BookingContext'
import { useAppConfig } from '../../context/AppConfigContext'
import { formatGigTimeRange } from '../../lib/bookings'
import { PASS_FOOTER_NOTE_MAX, PASS_HEADER_LABEL_MAX } from '../../lib/appConfig'
import {
  buildMergeValues,
  createGuestlistEntry,
  DEFAULT_TEMPLATE,
  deleteGuestlistEntry,
  fetchGuestlistEntries,
  fetchGuestlistTemplate,
  guestSerial,
  MAX_PLUS_ONES,
  PASS_TIERS,
  renderMergeTags,
  resolvePassStyle,
  saveGuestlistPassOverride,
  selectableGigs,
  toEventInfo,
  uploadVenueLogo,
} from '../../lib/guestlist'
import { buildGuestEmailText, buildGuestMailto } from '../../lib/guestlistEmail'
import { PASS_THEMES } from '../../lib/passThemes'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../../lib/classes'

const STATUS_TONES = {
  Pending: 'border-white/15 bg-white/5 text-zinc-300',
  Sent: 'border-emerald-300/30 bg-emerald-300/10 text-emerald-200',
  'Checked In': 'border-sky-300/30 bg-sky-300/10 text-sky-200',
}

const EMPTY_FORM = { guestName: '', guestEmail: '', guestPhone: '', plusOnes: 0, passTier: 'Guestlist' }
const SAMPLE_CODE = 'PREVIEW0001'
const SAMPLE_EVENT = { title: 'Your event', venue: 'Venue', date: '', timeRange: '23:00 – 00:30' }

export default function AddGuestlist() {
  const { currentUser } = useAuth()
  const { brandKit } = useAccount()
  const { gigs } = useBooking()
  const { guestlistPassDefaults } = useAppConfig()

  const [selectedGigId, setSelectedGigId] = useState('')
  const [entries, setEntries] = useState([])
  const [template, setTemplate] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [venueLogoUrl, setVenueLogoUrl] = useState('')
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState('')
  const [preview, setPreview] = useState(null)
  const [message, setMessage] = useState(null)

  const userId = currentUser?.id

  useEffect(() => {
    if (!userId) return
    let active = true
    Promise.all([fetchGuestlistEntries(userId), fetchGuestlistTemplate(userId)])
      .then(([rows, tpl]) => {
        if (!active) return
        setEntries(rows)
        setTemplate(tpl)
      })
      .catch((error) => active && setMessage({ tone: 'error', text: error.message }))
    return () => {
      active = false
    }
  }, [userId])

  // Only today and upcoming gigs are offered. The nearest one is selected unless the user picks another.
  const sortedGigs = useMemo(() => selectableGigs(gigs), [gigs])

  const gig = sortedGigs.find((item) => item.id === selectedGigId) ?? sortedGigs[0] ?? null
  const event = gig ? toEventInfo(gig) : null
  const roster = entries.filter((entry) => entry.gigId === gig?.id)
  const artist = {
    name: brandKit?.displayName || 'Your Name',
    logoSrc: brandKit?.logo || brandKit?.profilePicture || '',
  }
  const passStyle = resolvePassStyle(template?.passOverride, guestlistPassDefaults)

  const updateForm = (field) => (change) => setForm((current) => ({ ...current, [field]: change.target.value }))

  async function handleLogoChange(change) {
    const file = change.target.files?.[0]
    change.target.value = ''
    if (!file || !userId) return
    setUploadingLogo(true)
    setMessage(null)
    try {
      setVenueLogoUrl(await uploadVenueLogo(file, userId))
    } catch (error) {
      setMessage({ tone: 'error', text: error.message })
    } finally {
      setUploadingLogo(false)
    }
  }

  async function handleAddGuest(submit) {
    submit.preventDefault()
    if (!gig) return setMessage({ tone: 'error', text: 'Select a gig first.' })
    if (!form.guestName.trim()) return setMessage({ tone: 'error', text: 'Guest name is required.' })
    setSaving(true)
    setMessage(null)
    try {
      const entry = await createGuestlistEntry(userId, gig.id, {
        guestName: form.guestName.trim(),
        guestEmail: form.guestEmail.trim(),
        guestPhone: form.guestPhone.trim(),
        plusOnes: Math.min(MAX_PLUS_ONES, Math.max(0, Number(form.plusOnes) || 0)),
        passTier: form.passTier,
        venueLogoUrl,
      })
      setEntries((current) => [...current, entry])
      setForm(EMPTY_FORM)
      setMessage({ tone: 'success', text: `${entry.guestName} added. Pass code ${entry.passCode}.` })
    } catch (error) {
      setMessage({ tone: 'error', text: error.message })
    } finally {
      setSaving(false)
    }
  }

  // Builds the props the pass needs for one guest, including the QR image.
  async function buildPassProps(entry) {
    return {
      event: toEventInfo(gig),
      artist,
      venueLogoSrc: entry.venueLogoUrl,
      guest: {
        name: entry.guestName,
        plusOnes: entry.plusOnes,
        tier: entry.passTier,
        code: entry.passCode,
        serial: guestSerial(roster, entry),
      },
      qrSrc: await buildPassQr(entry.passCode),
      style: passStyle,
    }
  }

  async function handlePreview(entry) {
    setMessage(null)
    try {
      setPreview(await buildPassProps(entry))
    } catch (error) {
      setMessage({ tone: 'error', text: error.message })
    }
  }

  async function handleDownload(entry, format) {
    setBusyId(entry.id)
    setMessage(null)
    try {
      const canvas = await captureGuestPass(await buildPassProps(entry))
      const filename = passFileName(entry.guestName, entry.passCode, format)
      if (format === 'png') await downloadPassPng(canvas, filename)
      else await downloadPassPdf(canvas, filename)
    } catch (error) {
      setMessage({ tone: 'error', text: `Could not export the pass: ${error.message}` })
    } finally {
      setBusyId('')
    }
  }

  // Opens the user's mail app with a draft. The pass image cannot be attached this way, so the pass code is included in the text.
  function handleEmail(entry) {
    if (!entry.guestEmail) return setMessage({ tone: 'error', text: `${entry.guestName} has no email address.` })
    const current = template ?? DEFAULT_TEMPLATE
    const values = buildMergeValues(entry, toEventInfo(gig))
    const body = `${buildGuestEmailText({ template: current, values })}\n\nPass code: ${entry.passCode}`
    const subject = renderMergeTags(current.subjectLine, values)
    window.location.href = buildGuestMailto({ to: entry.guestEmail, subject, body })
  }

  async function handleDelete(entry) {
    setMessage(null)
    try {
      await deleteGuestlistEntry(entry.id)
      setEntries((current) => current.filter((item) => item.id !== entry.id))
    } catch (error) {
      setMessage({ tone: 'error', text: error.message })
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Guestlist"
        title="Add Guestlist"
        description="Pick a gig, add guests and export their branded passes. Send the passes from the Broadcast page."
      />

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

      <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl sm:p-6">
        <label className="block">
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">Gig</span>
          <select
            className={`${FIELD_INPUT} mt-2`}
            value={gig?.id ?? ''}
            onChange={(e) => setSelectedGigId(e.target.value)}
            disabled={!sortedGigs.length}
          >
            {!sortedGigs.length && <option value="">No upcoming gigs</option>}
            {sortedGigs.map((item) => (
              <option key={item.id} value={item.id}>
                {item.date} · {item.eventName || 'Untitled gig'} · {item.venue || 'No venue'}
              </option>
            ))}
          </select>
        </label>

        {event && (
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
            <Detail label="Event" value={event.title || 'Untitled gig'} />
            <Detail label="Venue" value={event.venue || 'Not set'} />
            <Detail label="Set time" value={formatGigTimeRange(gig) || 'TBC'} />
          </dl>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <form
          onSubmit={handleAddGuest}
          className="h-fit space-y-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl sm:p-6"
        >
          <h2 className="font-display text-lg font-semibold text-white">Add a guest</h2>

          <Field label="Full name">
            <input className={FIELD_INPUT} value={form.guestName} onChange={updateForm('guestName')} placeholder="e.g. Alex Morgan" required />
          </Field>
          <Field label="Email address">
            <input type="email" className={FIELD_INPUT} value={form.guestEmail} onChange={updateForm('guestEmail')} placeholder="guest@example.com" />
          </Field>
          <Field label="Phone / handle">
            <input className={FIELD_INPUT} value={form.guestPhone} onChange={updateForm('guestPhone')} placeholder="e.g. +27 82 000 0000 or @handle" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="+1s">
              <input
                type="number"
                min="0"
                max={MAX_PLUS_ONES}
                className={FIELD_INPUT}
                value={form.plusOnes}
                onChange={updateForm('plusOnes')}
              />
            </Field>
            <Field label="Pass tier">
              <select className={FIELD_INPUT} value={form.passTier} onChange={updateForm('passTier')}>
                {PASS_TIERS.map((tier) => (
                  <option key={tier} value={tier}>{tier}</option>
                ))}
              </select>
            </Field>
          </div>

          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">Venue logo (optional)</span>
            <div className="mt-2 flex items-center gap-3">
              {venueLogoUrl ? (
                <>
                  <img src={venueLogoUrl} alt="Venue logo preview" className="h-12 w-12 rounded-lg border border-white/15 bg-white object-contain p-1" />
                  <button type="button" onClick={() => setVenueLogoUrl('')} className={BUTTON_GHOST}>
                    <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> Remove
                  </button>
                </>
              ) : (
                <label className={`${BUTTON_GHOST} cursor-pointer`}>
                  <ImagePlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  {uploadingLogo ? 'Uploading…' : 'Upload venue logo'}
                  <input type="file" accept="image/*" className="sr-only" onChange={handleLogoChange} disabled={uploadingLogo} />
                </label>
              )}
            </div>
          </div>

          <button type="submit" className={`${BUTTON_PRIMARY} w-full`} disabled={saving || !gig}>
            <UserPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            {saving ? 'Adding…' : 'Add to guestlist'}
          </button>
        </form>

        <section className="min-w-0 rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-white">Roster</h2>
            <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-zinc-300">
              {roster.length} {roster.length === 1 ? 'guest' : 'guests'}
            </span>
          </div>

          {roster.length === 0 ? (
            <div className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-white/15 px-6 py-10 text-center">
              <Ticket className="h-8 w-8 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
              <p className="mt-3 font-display text-base font-semibold text-white">No guests on this gig yet</p>
              <p className="mt-1 max-w-sm text-sm text-zinc-400">Add your first guest with the form, then preview or export their pass.</p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-white/10">
              {roster.map((entry) => (
                <li key={entry.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">
                      {entry.guestName}
                      {entry.plusOnes > 0 && <span className="ml-2 text-xs font-medium text-zinc-400">+{entry.plusOnes}</span>}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-zinc-400">
                      {entry.passTier} · <span className="font-mono tracking-wider">{entry.passCode}</span>
                      {entry.guestEmail && <> · {entry.guestEmail}</>}
                    </p>
                    <span className={`mt-2 inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_TONES[entry.status] ?? STATUS_TONES.Pending}`}>
                      {entry.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <IconAction label="Preview pass" onClick={() => handlePreview(entry)} icon={Eye} />
                    <IconAction label="PNG" onClick={() => handleDownload(entry, 'png')} icon={Download} disabled={busyId === entry.id} />
                    <IconAction label="PDF" onClick={() => handleDownload(entry, 'pdf')} icon={FileText} disabled={busyId === entry.id} />
                    <IconAction label="Email" onClick={() => handleEmail(entry)} icon={Mail} />
                    <DeleteButton label="Delete" onConfirm={() => handleDelete(entry)} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {template && (
        <PassStyleCard
          userId={userId}
          artist={artist}
          event={event}
          defaults={guestlistPassDefaults}
          override={template.passOverride}
          onSaved={(override) => setTemplate((current) => ({ ...current, passOverride: override }))}
        />
      )}

      {preview && (
        <Modal title="Guest pass preview" onClose={() => setPreview(null)} widthClass="max-w-md">
          <div className="flex justify-center">
            <FitPassPreview>
              <GuestlistPass {...preview} />
            </FitPassPreview>
          </div>
        </Modal>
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
          <p className="mt-1 text-sm text-zinc-400">Applies to every pass you preview, export or send from this page.</p>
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

function Detail({ label, value }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">{label}</dt>
      <dd className="mt-1 truncate font-medium text-white">{value}</dd>
    </div>
  )
}

function IconAction({ label, onClick, icon: Icon, disabled = false }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`${BUTTON_GHOST} px-3 py-2 text-xs`}>
      <Icon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
      {label}
    </button>
  )
}
