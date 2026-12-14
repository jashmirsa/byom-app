import { useEffect, useMemo, useState } from 'react'
import { Download, Eye, FileText, ImagePlus, Mail, Ticket, UserPlus, X } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import Modal from '../../components/Modal'
import DeleteButton from '../../components/DeleteButton'
import GuestlistPass, {
  FitPassPreview,
  buildPassQr,
  captureGuestPass,
  capturePassAssets,
  downloadPassPdf,
  downloadPassPng,
  passFileName,
} from '../../components/guestlist/GuestlistPass'
import { useAuth } from '../../context/AuthContext'
import { useAccount } from '../../context/AccountContext'
import { useBooking } from '../../context/BookingContext'
import { useAppConfig } from '../../context/AppConfigContext'
import { formatGigTimeRange } from '../../lib/bookings'
import { GuestlistBinManager, GuestlistQuickPick } from '../../components/guestlist/GuestlistBin'
import { createGuestlistEntry,
  DEFAULT_TEMPLATE,
  deleteGuestlistContact,
  deleteGuestlistEntry,
  fetchGuestlistBin,
  fetchGuestlistEntries,
  fetchGuestlistTemplate,
  guestSerial,
  isOnRoster,
  markBinContactsInvited,
  markGuestlistEntriesSent,
  MAX_PLUS_ONES,
  normaliseEmail,
  PASS_TIERS,
  resolvePassStyle,
  saveGuestToBin,
  selectableGigs,
  toEventInfo,
  updateGuestlistContact,
  uploadVenueLogo,
} from '../../lib/guestlist'
import { isGuestlistEmailConnected, sendGuestPassEmail } from '../../lib/guestlistEmail'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../../lib/classes'

const STATUS_TONES = {
  Pending: 'border-white/15 bg-white/5 text-zinc-300',
  Sent: 'border-emerald-300/30 bg-emerald-300/10 text-emerald-200',
  'Checked In': 'border-sky-300/30 bg-sky-300/10 text-sky-200',
}

const EMPTY_FORM = { guestName: '', guestEmail: '', guestPhone: '', plusOnes: 0, passTier: 'Guestlist' }

export default function AddGuestlist() {
  const { currentUser } = useAuth()
  const { brandKit } = useAccount()
  const { gigs } = useBooking()
  const { guestlistPassDefaults } = useAppConfig()

  const [selectedGigId, setSelectedGigId] = useState('')
  const [entries, setEntries] = useState([])
  const [bin, setBin] = useState([])
  const [batchBusy, setBatchBusy] = useState(false)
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
    Promise.all([fetchGuestlistEntries(userId), fetchGuestlistTemplate(userId), fetchGuestlistBin(userId)])
      .then(([rows, tpl, contacts]) => {
        if (!active) return
        setEntries(rows)
        setTemplate(tpl)
        setBin(contacts)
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
    const email = normaliseEmail(form.guestEmail)
    if (email && roster.some((entry) => normaliseEmail(entry.guestEmail) === email)) {
      return setMessage({ tone: 'error', text: `${email} is already on this gig's guestlist.` })
    }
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
      await rememberInBin(entry)
    } catch (error) {
      setMessage({ tone: 'error', text: error.message })
    } finally {
      setSaving(false)
    }
  }

  // The guest is already on the roster at this point, so a bin failure is reported without undoing the entry.
  async function rememberInBin(entry) {
    try {
      const saved = await saveGuestToBin(
        userId,
        { fullName: entry.guestName, email: entry.guestEmail, phone: entry.guestPhone, passTier: entry.passTier, plusOnes: entry.plusOnes },
        bin,
      )
      setBin((current) => upsertBin(current, saved))
    } catch (error) {
      setMessage({ tone: 'error', text: `Guest added, but saving to the Guestlist Bin failed: ${error.message}` })
    }
  }

  function pickContact(contact) {
    setForm({
      guestName: contact.fullName,
      guestEmail: contact.email,
      guestPhone: contact.phone,
      plusOnes: contact.defaultPlusOnes ?? 0,
      passTier: contact.defaultTier,
    })
  }

  // Creates a pass for each selected bin guest who is not already on this gig's roster.
  async function addContactsToGig(contacts) {
    if (!gig) return setMessage({ tone: 'error', text: 'Select a gig first.' })
    const toAdd = contacts.filter((contact) => !isOnRoster(contact, roster))
    if (!toAdd.length) return setMessage({ tone: 'error', text: 'Those guests are already on this gig.' })
    setBatchBusy(true)
    setMessage(null)
    const added = []
    let failure = ''
    try {
      for (const contact of toAdd) {
        const entry = await createGuestlistEntry(userId, gig.id, {
          guestName: contact.fullName,
          guestEmail: contact.email,
          guestPhone: contact.phone,
          plusOnes: contact.defaultPlusOnes ?? 0,
          passTier: contact.defaultTier,
          venueLogoUrl,
        })
        added.push({ entry, contact })
      }
    } catch (error) {
      failure = error.message
    }
    if (added.length) {
      setEntries((current) => [...current, ...added.map((item) => item.entry)])
      try {
        const invitedAt = new Date().toISOString()
        await markBinContactsInvited(added.map((item) => item.contact.id), invitedAt)
        setBin((current) =>
          current.map((item) => (added.some((done) => done.contact.id === item.id) ? { ...item, lastInvitedAt: invitedAt } : item)),
        )
      } catch (error) {
        failure = failure || `Guests added, but marking them invited failed: ${error.message}`
      }
    }
    setBatchBusy(false)
    if (failure) setMessage({ tone: 'error', text: `Added ${added.length} of ${toAdd.length}. ${failure}` })
    else setMessage({ tone: 'success', text: `Added ${added.length} ${added.length === 1 ? 'guest' : 'guests'} to this gig.` })
  }

  async function saveBinContact(contactId, fields) {
    const saved = await updateGuestlistContact(contactId, fields)
    setBin((current) => upsertBin(current, saved))
  }

  async function removeBinContact(contactId) {
    await deleteGuestlistContact(contactId)
    setBin((current) => current.filter((item) => item.id !== contactId))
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

  // Sends the pass through the email service. The guest is marked Sent only after delivery is confirmed.
  async function handleEmail(entry) {
    setMessage(null)
    if (!entry.guestEmail) return setMessage({ tone: 'error', text: `${entry.guestName} has no email address.` })
    if (!isGuestlistEmailConnected()) {
      return setMessage({ tone: 'error', text: 'Sign in and configure Supabase to send guestlist emails.' })
    }
    setBusyId(entry.id)
    try {
      const pass = await capturePassAssets(await buildPassProps(entry))
      await sendGuestPassEmail({
        entry,
        template: template ?? DEFAULT_TEMPLATE,
        event: toEventInfo(gig),
        artistName: artist.name,
        pass,
      })
      const sentAt = new Date().toISOString()
      await markGuestlistEntriesSent([entry.id], sentAt)
      setEntries((current) => current.map((item) => (item.id === entry.id ? { ...item, status: 'Sent', sentAt } : item)))
      setMessage({ tone: 'success', text: `Pass sent to ${entry.guestEmail}.` })
    } catch (error) {
      setMessage({ tone: 'error', text: `Could not send to ${entry.guestName}: ${error.message}` })
    } finally {
      setBusyId('')
    }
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

          <GuestlistQuickPick
            bin={bin}
            roster={roster}
            onPick={pickContact}
            onAddSelected={addContactsToGig}
            busy={batchBusy}
          />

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
                    <IconAction label="Email" onClick={() => handleEmail(entry)} icon={Mail} disabled={busyId === entry.id} />
                    <DeleteButton label="Delete" onConfirm={() => handleDelete(entry)} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <details className="group rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl sm:p-6">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
          <span className="font-display text-lg font-semibold text-white">Guestlist Bin</span>
          <span className="text-xs text-zinc-400">{bin.length} saved {bin.length === 1 ? 'guest' : 'guests'}</span>
        </summary>
        <p className="mt-2 text-sm text-zinc-400">Guests are saved here automatically when you add them. Search, edit or remove them at any time.</p>
        <div className="mt-5">
          <GuestlistBinManager bin={bin} onSave={saveBinContact} onDelete={removeBinContact} />
        </div>
      </details>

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

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">{label}</span>
      <div className="mt-2">{children}</div>
    </label>
  )
}

function upsertBin(current, saved) {
  return [...current.filter((item) => item.id !== saved.id), saved].sort((a, b) => a.fullName.localeCompare(b.fullName))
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
