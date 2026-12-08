import { useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Copy, Mail, Save, Trash2, RotateCcw } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import Segmented from '../../components/Segmented'
import TextField from '../../components/TextField'
import { useAccount } from '../../context/AccountContext'
import { useMedia } from '../../context/MediaContext'
import { useNetworking } from '../../context/NetworkingContext'
import { useToast } from '../../context/ToastContext'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'
import { buildArtistProfile, buildPitch, mailtoHref, PITCH_TYPES } from '../../lib/networking'

const PITCH_OPTIONS = PITCH_TYPES.map((type) => ({ value: type.value, label: type.label }))

// Router state can prefill the pitch from Find Venues or Find Brands.
function readPrefill(state) {
  const recipient = state?.recipient ?? {}
  return {
    pitchType: state?.pitchType ?? 'venue',
    recipientName: recipient.name ?? '',
    recipientEmail: recipient.email ?? '',
    company: recipient.company ?? '',
    linkValue: recipient.kind && recipient.id ? `${recipient.kind}:${recipient.id}` : '',
  }
}

export default function DraftPitch() {
  const location = useLocation()
  const { notify } = useToast()
  const { isDJ } = useAccount()
  const { pressKit } = useMedia()
  const { scoutedVenues, brandCrm, savedPitches, savePitch, deletePitch } = useNetworking()
  const [prefill] = useState(() => readPrefill(location.state))

  const [pitchType, setPitchType] = useState(prefill.pitchType)
  const [recipientName, setRecipientName] = useState(prefill.recipientName)
  const [recipientEmail, setRecipientEmail] = useState(prefill.recipientEmail)
  const [company, setCompany] = useState(prefill.company)
  const [linkValue, setLinkValue] = useState(prefill.linkValue)
  // Null means the draft follows the template; a user edit switches to manual text.
  const [manual, setManual] = useState(null)

  const artist = useMemo(() => buildArtistProfile({ isDJ, pressKit }), [isDJ, pressKit])
  const generated = useMemo(
    () => buildPitch(pitchType, { ...artist, recipientName, company }),
    [pitchType, artist, recipientName, company],
  )
  const current = manual ?? generated

  const linkOptions = useMemo(
    () => [
      { value: '', label: 'Not linked' },
      ...scoutedVenues.map((venue) => ({ value: `venue:${venue.id}`, label: `Venue: ${venue.name}` })),
      ...brandCrm.map((brand) => ({ value: `brand:${brand.id}`, label: `Brand: ${brand.brandName}` })),
    ],
    [scoutedVenues, brandCrm],
  )

  const linkedTo = useMemo(() => {
    if (!linkValue) return null
    const [kind, id] = linkValue.split(':')
    const record = kind === 'venue' ? scoutedVenues.find((item) => item.id === id) : brandCrm.find((item) => item.id === id)
    if (!record) return null
    return { kind, id, name: record.name ?? record.brandName }
  }, [linkValue, scoutedVenues, brandCrm])

  const updateManual = (patch) => setManual({ ...current, ...patch })

  const copyDraft = async () => {
    const text = current.subject ? `Subject: ${current.subject}\n\n${current.body}` : current.body
    try {
      await navigator.clipboard.writeText(text)
      notify('Pitch copied to clipboard')
    } catch {
      notify('Could not copy. Select the text and copy it manually.', 'error')
    }
  }

  const handleSave = () => {
    savePitch({
      pitchType,
      recipientName: recipientName.trim(),
      recipientEmail: recipientEmail.trim(),
      linkedTo,
      subject: current.subject,
      body: current.body,
      savedAt: new Date().toISOString(),
    })
    notify('Pitch saved')
  }

  const handleDelete = (id) => {
    deletePitch(id)
    notify('Saved pitch removed', 'info')
  }

  return (
    <>
      <PageHeader
        eyebrow="Networking"
        title="Draft A Pitch"
        description="Build a pitch from your Press Kit details. Edit freely, then copy, email, or save it."
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section className="glass flex flex-col gap-5 rounded-2xl p-5">
          <Segmented label="Pitch type" options={PITCH_OPTIONS} value={pitchType} onChange={setPitchType} />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <TextField label="Recipient name" value={recipientName} onChange={(event) => setRecipientName(event.target.value)} />
            <TextField label="Recipient email" type="email" value={recipientEmail} onChange={(event) => setRecipientEmail(event.target.value)} />
            <TextField label="Company or event" value={company} onChange={(event) => setCompany(event.target.value)} />
            <TextField label="Linked to" value={linkValue} onChange={(event) => setLinkValue(event.target.value)} options={linkOptions} />
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs text-zinc-300">
            <p className="font-medium text-white">Pulled from your Press Kit</p>
            <p className="mt-1">Artist: {artist.artist}</p>
            <p className="mt-1">Tagline: {artist.tagline}</p>
            <p className="mt-1">Highlights: {artist.highlights || 'None added yet'}</p>
            <p className="mt-1">Press kit link: {artist.kitLink || 'Add a website in the Press Kit'}</p>
          </div>

          <label className="flex flex-col gap-2">
            <span className="text-xs font-medium tracking-[0.12em] text-zinc-400 uppercase">Subject</span>
            <input
              value={current.subject}
              onChange={(event) => updateManual({ subject: event.target.value })}
              disabled={pitchType === 'dm'}
              placeholder={pitchType === 'dm' ? 'DMs have no subject line' : 'Subject line'}
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-white/40 focus:outline-none disabled:opacity-50"
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-xs font-medium tracking-[0.12em] text-zinc-400 uppercase">Message</span>
            <textarea
              value={current.body}
              onChange={(event) => updateManual({ body: event.target.value })}
              rows={12}
              className="resize-y rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-sm leading-relaxed text-white focus:border-white/40 focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={copyDraft} className={BUTTON_PRIMARY}>
              <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Copy
            </button>
            {recipientEmail ? (
              <a href={mailtoHref(recipientEmail.trim(), current.subject, current.body)} className={BUTTON_GHOST}>
                <Mail className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Open in email
              </a>
            ) : (
              <span className="self-center text-xs text-zinc-500">Add a recipient email to open in your mail app.</span>
            )}
            <button type="button" onClick={handleSave} className={BUTTON_GHOST}>
              <Save className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Save pitch
            </button>
            {manual && (
              <button type="button" onClick={() => setManual(null)} className={BUTTON_GHOST}>
                <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Reset to template
              </button>
            )}
          </div>
        </section>

        <section className="glass flex flex-col gap-4 rounded-2xl p-5">
          <h2 className="text-xs font-semibold tracking-[0.14em] text-zinc-300 uppercase">Saved pitches</h2>
          {savedPitches.length === 0 ? (
            <p className="text-sm text-zinc-400">No saved pitches yet. Save a draft to keep it here.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {savedPitches.map((pitch) => (
                <li key={pitch.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">{pitch.subject || 'Untitled DM'}</p>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {pitch.recipientName || 'No recipient'}
                        {pitch.linkedTo ? ` · ${pitch.linkedTo.kind === 'venue' ? 'Venue' : 'Brand'}: ${pitch.linkedTo.name}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(pitch.id)}
                      aria-label="Delete saved pitch"
                      className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                  <p className="mt-3 line-clamp-3 text-xs whitespace-pre-line text-zinc-300">{pitch.body}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
