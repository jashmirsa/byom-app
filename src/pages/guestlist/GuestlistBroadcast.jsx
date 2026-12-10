import { useEffect, useMemo, useState } from 'react'
import { Save, Send } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import GuestlistPass, { FitPassPreview, buildPassQr, capturePassAssets } from '../../components/guestlist/GuestlistPass'
import { useAuth } from '../../context/AuthContext'
import { useAccount } from '../../context/AccountContext'
import { useBooking } from '../../context/BookingContext'
import { useAppConfig } from '../../context/AppConfigContext'
import {
  buildMergeValues,
  DEFAULT_TEMPLATE,
  fetchGuestlistEntries,
  fetchGuestlistTemplate,
  guestSerial,
  markGuestlistEntriesSent,
  MERGE_TAGS,
  renderMergeTags,
  resolvePassStyle,
  saveGuestlistTemplate,
  selectableGigs,
  toEventInfo,
} from '../../lib/guestlist'
import {
  isGuestlistEmailConnected,
  GUESTLIST_SENDER,
  sendGuestPassEmail,
} from '../../lib/guestlistEmail'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../../lib/classes'

const TEMPLATE_FIELDS = [
  { key: 'subjectLine', label: 'Subject line', multiline: false },
  { key: 'headingText', label: 'Header greeting', multiline: false },
  { key: 'bodyMessage', label: 'Custom body message', multiline: true },
  { key: 'footerNote', label: 'Footer / door instructions', multiline: true },
]

export default function GuestlistBroadcast() {
  const { currentUser } = useAuth()
  const { brandKit } = useAccount()
  const { gigs } = useBooking()
  const { guestlistPassDefaults } = useAppConfig()
  const userId = currentUser?.id

  const [template, setTemplate] = useState(DEFAULT_TEMPLATE)
  const [templateLoaded, setTemplateLoaded] = useState(false)
  const [entries, setEntries] = useState([])
  const [selectedGigId, setSelectedGigId] = useState('')
  const [selection, setSelection] = useState({ gigId: '', ids: [] })
  const [previewChoice, setPreviewChoice] = useState({ gigId: '', id: '' })
  const [previewQr, setPreviewQr] = useState('')
  const [saving, setSaving] = useState(false)
  const [sending, setSending] = useState(false)
  const [progress, setProgress] = useState(null)
  const [message, setMessage] = useState(null)

  const artist = {
    name: brandKit?.displayName || 'Your Name',
    logoSrc: brandKit?.logo || brandKit?.profilePicture || '',
  }

  useEffect(() => {
    if (!userId) return
    let active = true
    Promise.all([fetchGuestlistTemplate(userId), fetchGuestlistEntries(userId)])
      .then(([tpl, rows]) => {
        if (!active) return
        setTemplate(tpl)
        setTemplateLoaded(true)
        setEntries(rows)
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
  const roster = useMemo(() => entries.filter((entry) => entry.gigId === gig?.id), [entries, gig?.id])
  const passStyle = resolvePassStyle(template.passOverride, guestlistPassDefaults)
  const passGuest = (entry) => ({
    name: entry.guestName,
    plusOnes: entry.plusOnes,
    tier: entry.passTier,
    code: entry.passCode,
    serial: guestSerial(roster, entry),
  })
  // Selection and preview are derived per gig, so switching gigs needs no reset effect.
  const defaultIds = roster.filter((entry) => entry.status !== 'Sent' && entry.guestEmail).map((entry) => entry.id)
  const selectedIds = selection.gigId === gig?.id ? selection.ids : defaultIds
  const preview = (previewChoice.gigId === gig?.id && roster.find((entry) => entry.id === previewChoice.id)) || roster[0] || null
  const previewCode = preview?.passCode ?? ''

  useEffect(() => {
    let active = true
    if (!previewCode) return
    buildPassQr(previewCode).then((src) => active && setPreviewQr(src))
    return () => {
      active = false
    }
  }, [previewCode])

  const updateTemplate = (key) => (change) => setTemplate((current) => ({ ...current, [key]: change.target.value }))

  function insertTag(key, tag) {
    setTemplate((current) => ({ ...current, [key]: `${current[key] ?? ''}{{${tag}}}` }))
  }

  // Restores the default copy in the form only. The user still saves the template to persist it.
  function resetDefaultCopy() {
    setTemplate((current) => ({ ...current, ...DEFAULT_TEMPLATE }))
    setMessage({ tone: 'success', text: 'Default copy restored. Save the template to keep it.' })
  }

  async function handleSaveTemplate(submit) {
    submit.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      await saveGuestlistTemplate(userId, template)
      setMessage({ tone: 'success', text: 'Template saved.' })
    } catch (error) {
      setMessage({ tone: 'error', text: error.message })
    } finally {
      setSaving(false)
    }
  }

  function toggleGuest(id) {
    const next = selectedIds.includes(id) ? selectedIds.filter((item) => item !== id) : [...selectedIds, id]
    setSelection({ gigId: gig?.id, ids: next })
  }

  async function handleSend() {
    setMessage(null)
    if (!isGuestlistEmailConnected()) {
      return setMessage({ tone: 'error', text: 'Sign in and configure Supabase to send guestlist emails.' })
    }
    const targets = roster.filter((entry) => selectedIds.includes(entry.id) && entry.guestEmail)
    if (!targets.length) return setMessage({ tone: 'error', text: 'Select at least one guest with an email address.' })

    setSending(true)
    const sentIds = []
    let failed = 0
    const failureReasons = []
    for (const [index, entry] of targets.entries()) {
      setProgress({ done: index, total: targets.length })
      try {
        const pass = await capturePassAssets({
          event,
          artist,
          venueLogoSrc: entry.venueLogoUrl,
          guest: passGuest(entry),
          qrSrc: await buildPassQr(entry.passCode),
          style: passStyle,
        })
        await sendGuestPassEmail({ entry, template, event, artistName: artist.name, pass })
        // Marked per guest only after the email service confirms delivery.
        const sentAt = new Date().toISOString()
        await markGuestlistEntriesSent([entry.id], sentAt)
        sentIds.push(entry.id)
        setEntries((current) => current.map((item) => (item.id === entry.id ? { ...item, status: 'Sent', sentAt } : item)))
      } catch (error) {
        console.error(`[guestlist broadcast] ${entry.guestName} failed`, error)
        failed += 1
        failureReasons.push(error?.message || 'Unknown error')
      }
    }

    setProgress(null)
    setSending(false)
    setSelection({ gigId: gig?.id, ids: selectedIds.filter((id) => !sentIds.includes(id)) })
    if (failed) {
      const reasons = [...new Set(failureReasons)].join('; ')
      setMessage({ tone: 'error', text: `Sent ${sentIds.length}. ${failed} failed: ${reasons}` })
    } else {
      setMessage({ tone: 'success', text: `Sent ${sentIds.length} ${sentIds.length === 1 ? 'pass' : 'passes'}.` })
    }
  }

  const previewValues = preview ? buildMergeValues(preview, event) : null

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Guestlist"
        title="Send Guestlist Broadcast"
        description="Design the email once, then send each guest their branded pass. Guests are marked as Sent only after delivery is confirmed."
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

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <form
          onSubmit={handleSaveTemplate}
          className="h-fit space-y-5 rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl sm:p-6"
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">Email template</h2>
                <p className="mt-1 text-sm text-zinc-400">Click a tag to insert it where you are typing.</p>
              </div>
              <button
                type="button"
                onClick={resetDefaultCopy}
                className="shrink-0 rounded-full px-2.5 py-1 text-xs text-zinc-400 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                Reset default
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {MERGE_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => insertTag('bodyMessage', tag)}
                  className="rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-[11px] text-zinc-200 transition hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  title="Insert into the body message"
                >
                  {`{{${tag}}}`}
                </button>
              ))}
            </div>
          </div>

          {TEMPLATE_FIELDS.map(({ key, label, multiline }) => (
            <label key={key} className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">{label}</span>
              {multiline ? (
                <textarea
                  rows={key === 'bodyMessage' ? 6 : 3}
                  className={`${FIELD_INPUT} mt-2 resize-y`}
                  value={template[key] ?? ''}
                  onChange={updateTemplate(key)}
                />
              ) : (
                <input className={`${FIELD_INPUT} mt-2`} value={template[key] ?? ''} onChange={updateTemplate(key)} />
              )}
            </label>
          ))}

          <button type="submit" className={`${BUTTON_GHOST} w-full`} disabled={saving || !templateLoaded}>
            <Save className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            {saving ? 'Saving…' : 'Save template'}
          </button>
        </form>

        <section className="min-w-0 space-y-5 rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl sm:p-6">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">Gig</span>
            <select
              className={`${FIELD_INPUT} mt-2`}
              value={gig?.id ?? ''}
              onChange={(change) => setSelectedGigId(change.target.value)}
              disabled={!sortedGigs.length}
            >
              {!sortedGigs.length && <option value="">No upcoming gigs</option>}
              {sortedGigs.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.date} · {item.eventName || 'Untitled gig'}
                </option>
              ))}
            </select>
          </label>

          {!roster.length ? (
            <p className="rounded-xl border border-dashed border-white/15 px-4 py-8 text-center text-sm text-zinc-400">
              No guests on this gig yet. Add guests on the Add Guestlist page first.
            </p>
          ) : (
            <>
              <div>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-base font-semibold text-white">Recipients</h2>
                  <button
                    type="button"
                    className={`${BUTTON_GHOST} px-3 py-1.5 text-xs`}
                    onClick={() =>
                      setSelection({ gigId: gig?.id, ids: defaultIds })
                    }
                  >
                    Select all unsent
                  </button>
                </div>
                <ul className="mt-3 max-h-56 space-y-2 overflow-y-auto pr-1">
                  {roster.map((entry) => (
                    <li key={entry.id}>
                      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm transition hover:bg-white/[0.07]">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-white"
                          checked={selectedIds.includes(entry.id)}
                          onChange={() => toggleGuest(entry.id)}
                          disabled={!entry.guestEmail}
                        />
                        <span className="min-w-0 flex-1 truncate text-white">{entry.guestName}</span>
                        <span className="truncate text-xs text-zinc-400">
                          {entry.guestEmail || 'No email'}
                        </span>
                        <span className="rounded-full border border-white/15 px-2 py-0.5 text-[11px] text-zinc-300">{entry.status}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <label className="block min-w-0 flex-1">
                  <span className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">Preview guest</span>
                  <select
                    className={`${FIELD_INPUT} mt-2`}
                    value={preview?.id ?? ''}
                    onChange={(change) => setPreviewChoice({ gigId: gig?.id, id: change.target.value })}
                  >
                    {roster.map((entry) => (
                      <option key={entry.id} value={entry.id}>{entry.guestName}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={handleSend}
                  disabled={sending || !selectedIds.length}
                  className={`${BUTTON_PRIMARY} sm:mt-6`}
                >
                  <Send className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  {sending && progress
                    ? `Sending ${progress.done + 1} of ${progress.total}…`
                    : `Send to ${selectedIds.length} ${selectedIds.length === 1 ? 'guest' : 'guests'}`}
                </button>
              </div>
              <p className="text-xs text-zinc-500">
                Sender: <span className="font-mono text-zinc-400">{GUESTLIST_SENDER}</span>
              </p>
            </>
          )}

          {preview && previewValues && (
            <div>
              <EmailPreview
                template={template}
                values={previewValues}
                artistName={artist.name}
                passProps={{
                  event,
                  artist,
                  venueLogoSrc: preview.venueLogoUrl,
                  guest: passGuest(preview),
                  qrSrc: previewQr,
                  style: passStyle,
                }}
              />
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

// Mirrors the HTML email layout in-app. The real email references the pass as cid:guest-pass, which only renders once sent.
function EmailPreview({ template, values, artistName, passProps }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 text-zinc-200">
      <div className="border-b border-white/10 px-5 py-3 text-xs text-zinc-500">
        {artistName} · Guestlist
      </div>
      <div className="space-y-4 px-5 py-6">
        <p className="font-display text-xl font-semibold text-white">{renderMergeTags(template.headingText, values)}</p>
        <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-300">{renderMergeTags(template.bodyMessage, values)}</p>
        <div className="flex justify-center py-2">
          <FitPassPreview>
            <GuestlistPass {...passProps} />
          </FitPassPreview>
        </div>
        {template.footerNote && (
          <p className="whitespace-pre-line border-t border-white/10 pt-4 text-xs leading-relaxed text-zinc-400">
            {renderMergeTags(template.footerNote, values)}
          </p>
        )}
      </div>
    </div>
  )
}
