import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Copy, Download, Loader2, Plus, Ticket, Trash2, User, Users } from 'lucide-react'
import { fetchTiers } from '../../../lib/ticketbro/data'
import { PASS_LABEL_PRESETS, buildPassLayouts, exportPassesPdf, normalizePassDesign } from '../../../lib/ticketbro/passRender'
import { issuePasses, saveTicketDesign } from '../../../lib/ticketbro/passes'
import { uploadMediaFile } from '../../../lib/storage'
import { useAuth } from '../../../context/AuthContext'
import { BTN_PRIMARY, BTN_SECONDARY, ErrorNote, Field, INPUT, LABEL, PANEL, PageTitle } from '../components/TicketBroUi'
import IssuanceHistory from './IssuanceHistory'
import PassDesigner from './PassDesigner'

const MAX_PASSES = 500
const MAX_ROWS = 200
const MAX_PER_GUEST = 20
const SAMPLE_TOKEN = 'PREVIEWPREVIEWPREVIEWPREVIEWPREVIEW0000'

const MODES = [
  { key: 'single_guest', label: 'Single guest', description: 'One named comp pass for one guest.', icon: User },
  { key: 'guest_batch', label: 'Guest batch', description: 'Several named guests, each with their own pass.', icon: Users },
  { key: 'anonymous_batch', label: 'Anonymous batch', description: 'Unnamed passes for a printed run.', icon: Ticket },
]

const emptyGuest = () => ({ name: '', email: '', phone: '', quantity: 1 })
const isEmail = (value) => !value || /^\S+@\S+\.\S+$/.test(value)
const passUrl = (token) => `${window.location.origin}/t/${token}`
const slugify = (text) => (text || 'ticketbro').toLowerCase().replace(/[^a-z0-9]+/g, '-')

export default function IssueTicketsView({ event }) {
  const { currentUser } = useAuth()
  const [mode, setMode] = useState('single_guest')
  const [guest, setGuest] = useState(emptyGuest)
  const [rows, setRows] = useState([emptyGuest()])
  const [anonQty, setAnonQty] = useState(10)
  const [passLabel, setPassLabel] = useState('Complimentary')
  const [batchLabel, setBatchLabel] = useState('')
  const [customNote, setCustomNote] = useState('')
  const [tierId, setTierId] = useState('')
  const [tiers, setTiers] = useState([])
  const [sheet, setSheet] = useState('card')

  const [savedDesign, setSavedDesign] = useState(() => normalizePassDesign(event.ticketDesign))
  const [design, setDesign] = useState(savedDesign)
  const [designSaving, setDesignSaving] = useState(false)
  const [designError, setDesignError] = useState('')
  const [coverBusy, setCoverBusy] = useState(false)
  const [previewLayout, setPreviewLayout] = useState(null)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [historyKey, setHistoryKey] = useState(0)

  const totalPasses =
    mode === 'single_guest'
      ? 1
      : mode === 'guest_batch'
        ? rows.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0)
        : Number(anonQty) || 0

  const previewName = mode === 'single_guest' ? guest.name : rows[0]?.name
  const dirty = JSON.stringify(design) !== JSON.stringify(savedDesign)

  useEffect(() => {
    let alive = true
    fetchTiers(event.id)
      .then((list) => {
        if (alive) setTiers(list)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [event.id])

  useEffect(() => {
    let alive = true
    buildPassLayouts({
      event,
      design,
      passLabel: passLabel.trim() || 'Complimentary',
      passTotal: Math.max(1, totalPasses),
      tickets: [{ holderName: previewName || 'Guest Name', passNumber: 1, shortCode: 'TB-PREV', qrToken: SAMPLE_TOKEN }],
    })
      .then(([layout]) => {
        if (alive) setPreviewLayout(layout)
      })
      .catch(() => {
        if (alive) setPreviewLayout(null)
      })
    return () => {
      alive = false
    }
  }, [event, design, passLabel, previewName, totalPasses])

  const updateRow = (index, patch) =>
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)))

  const removeRow = (index) => setRows((prev) => prev.filter((_, i) => i !== index))

  async function handleCoverUpload(file) {
    setCoverBusy(true)
    setDesignError('')
    try {
      const url = await uploadMediaFile(file, `ticketbro/${currentUser?.id}/${event.id}/pass-cover-${Date.now()}`, {
        maxDimension: 1400,
      })
      setDesign((prev) => ({ ...prev, custom_cover_url: url }))
    } catch (err) {
      setDesignError(err?.message || 'Cover upload failed.')
    } finally {
      setCoverBusy(false)
    }
  }

  function validate() {
    if (!passLabel.trim()) return 'Enter a pass label.'
    if (mode === 'single_guest') {
      if (!guest.name.trim()) return 'Enter the guest name.'
      if (!isEmail(guest.email.trim())) return 'Enter a valid email address.'
    }
    if (mode === 'guest_batch') {
      if (rows.length > MAX_ROWS) return `A batch can hold up to ${MAX_ROWS} guests.`
      for (const row of rows) {
        if (!row.name.trim()) return 'Every guest needs a name.'
        if (!isEmail(row.email.trim())) return `Enter a valid email for ${row.name.trim()}.`
        const quantity = Number(row.quantity)
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_PER_GUEST) {
          return `Each guest takes 1 to ${MAX_PER_GUEST} passes.`
        }
      }
    }
    if (mode === 'anonymous_batch' && (!Number.isInteger(Number(anonQty)) || Number(anonQty) < 1)) {
      return 'Enter how many passes to issue.'
    }
    if (totalPasses < 1 || totalPasses > MAX_PASSES) return `Issue between 1 and ${MAX_PASSES} passes at a time.`
    return ''
  }

  function buildEntries() {
    if (mode === 'single_guest') {
      return [{ name: guest.name.trim(), email: guest.email.trim(), phone: guest.phone.trim(), quantity: 1 }]
    }
    if (mode === 'guest_batch') {
      return rows.map((row) => ({
        name: row.name.trim(),
        email: row.email.trim(),
        phone: row.phone.trim(),
        quantity: Number(row.quantity),
      }))
    }
    return [{ name: '', email: '', phone: '', quantity: Number(anonQty) }]
  }

  async function handleIssue() {
    const problem = validate()
    if (problem) {
      setError(problem)
      return
    }
    setSubmitting(true)
    setError('')
    setResult(null)
    try {
      const label = passLabel.trim()
      const issued = await issuePasses({
        eventId: event.id,
        mode,
        batchLabel: batchLabel.trim(),
        passLabel: label,
        customNote: customNote.trim(),
        tierId,
        entries: buildEntries(),
        design,
      })
      const layouts = await buildPassLayouts({
        event,
        design,
        passLabel: label,
        passTotal: issued.passes.length,
        tickets: issued.passes,
      })
      setResult({ passes: issued.passes, layouts, label })
      setHistoryKey((key) => key + 1)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function downloadResult() {
    if (!result) return
    try {
      await exportPassesPdf({
        layouts: result.layouts,
        sheet,
        fileName: `${slugify(event.title)}-${slugify(result.label)}-${result.passes.length}.pdf`,
      })
    } catch (err) {
      setError(err.message)
    }
  }

  async function copyAllLinks() {
    if (!result) return
    await navigator.clipboard.writeText(result.passes.map((pass) => passUrl(pass.qrToken)).join('\n'))
  }

  async function handleSaveDesign() {
    setDesignSaving(true)
    setDesignError('')
    try {
      await saveTicketDesign(event.id, design)
      setSavedDesign(design)
    } catch (err) {
      setDesignError(err.message)
    } finally {
      setDesignSaving(false)
    }
  }

  const inputClass = INPUT

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="Tickets / Issue"
        title="Issue comp tickets"
        description="Issue complimentary passes, design them, and print or share them. Each pass has a QR code that can be scanned at the door."
        actions={
          <Link to={`/ticketbro/events/${event.id}/tickets`} className={BTN_SECONDARY}>
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Tickets & Sales
          </Link>
        }
      />

      <div className="grid gap-3 md:grid-cols-3">
        {MODES.map((item) => {
          const active = mode === item.key
          const Icon = item.icon
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setMode(item.key)}
              className={`rounded-2xl border p-4 text-left backdrop-blur-xl transition ${
                active
                  ? 'border-white/30 bg-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]'
                  : 'border-white/[0.08] bg-white/[0.03] hover:border-white/[0.18]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className={`h-4 w-4 ${active ? 'text-white' : 'text-[#8A8F98]'}`} />
                <span className="text-sm font-medium text-white">{item.label}</span>
              </span>
              <span className="mt-2 block text-xs text-[#8A8F98]">{item.description}</span>
            </button>
          )
        })}
      </div>

      <section className={`${PANEL} p-5 sm:p-6`}>
        <div className="space-y-6">
          {mode === 'single_guest' ? (
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Guest name" className="md:col-span-1">
                <input className={inputClass} value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} />
              </Field>
              <Field label="Email" hint="Stored on the pass. Automatic email sending is not wired yet.">
                <input className={inputClass} type="email" value={guest.email} onChange={(e) => setGuest({ ...guest, email: e.target.value })} />
              </Field>
              <Field label="Phone">
                <input className={inputClass} value={guest.phone} onChange={(e) => setGuest({ ...guest, phone: e.target.value })} />
              </Field>
            </div>
          ) : null}

          {mode === 'guest_batch' ? (
            <div className="space-y-2">
              <div className="hidden gap-2 text-[11px] font-medium uppercase tracking-[0.12em] text-[#8A8F98] sm:grid sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1.2fr)_minmax(0,0.9fr)_72px_40px]">
                <span>Name</span>
                <span>Email</span>
                <span>Phone</span>
                <span>Passes</span>
                <span />
              </div>
              {rows.map((row, index) => (
                <div key={index} className="grid gap-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1.2fr)_minmax(0,0.9fr)_72px_40px] sm:items-center">
                  <input className={inputClass} placeholder="Name" value={row.name} onChange={(e) => updateRow(index, { name: e.target.value })} />
                  <input className={inputClass} placeholder="Email" value={row.email} onChange={(e) => updateRow(index, { email: e.target.value })} />
                  <input className={inputClass} placeholder="Phone" value={row.phone} onChange={(e) => updateRow(index, { phone: e.target.value })} />
                  <input
                    className={inputClass}
                    type="number"
                    min={1}
                    max={MAX_PER_GUEST}
                    value={row.quantity}
                    onChange={(e) => updateRow(index, { quantity: e.target.value })}
                  />
                  <button
                    type="button"
                    aria-label="Remove guest"
                    disabled={rows.length === 1}
                    onClick={() => removeRow(index)}
                    className="flex h-9 w-10 items-center justify-center rounded-lg border border-white/[0.08] text-[#8A8F98] transition hover:text-rose-300 disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  className={BTN_SECONDARY}
                  disabled={rows.length >= MAX_ROWS}
                  onClick={() => setRows((prev) => [...prev, emptyGuest()])}
                >
                  <Plus className="h-3.5 w-3.5" /> Add guest
                </button>
                <span className="text-xs text-[#8A8F98]">{totalPasses} pass{totalPasses === 1 ? '' : 'es'} in this batch</span>
              </div>
            </div>
          ) : null}

          {mode === 'anonymous_batch' ? (
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Number of passes" hint={`Up to ${MAX_PASSES} per batch`}>
                <input
                  className={inputClass}
                  type="number"
                  min={1}
                  max={MAX_PASSES}
                  value={anonQty}
                  onChange={(e) => setAnonQty(e.target.value)}
                />
              </Field>
              <p className="self-end pb-2 text-xs text-[#8A8F98]">
                Anonymous passes carry no guest name. Each one is numbered and has its own QR code.
              </p>
            </div>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Pass label">
              <div className="space-y-2">
                <input className={inputClass} maxLength={24} value={passLabel} onChange={(e) => setPassLabel(e.target.value)} />
                <div className="flex flex-wrap gap-1.5">
                  {PASS_LABEL_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setPassLabel(preset)}
                      className={`rounded-md border px-2.5 py-1 text-xs transition ${
                        passLabel === preset
                          ? 'border-white/40 bg-white/[0.08] text-white'
                          : 'border-white/[0.08] text-[#8A8F98] hover:text-white'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </Field>
            <Field label="Counts against tier" hint="Optional. Choose a tier to tie passes to its capacity.">
              <select className={inputClass} value={tierId} onChange={(e) => setTierId(e.target.value)}>
                <option value="">No tier</option>
                {tiers.map((tier) => (
                  <option key={tier.id} value={tier.id}>
                    {tier.displayName ?? tier.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Batch name" hint="Internal. Helps you find this batch later.">
              <input className={inputClass} maxLength={80} value={batchLabel} onChange={(e) => setBatchLabel(e.target.value)} />
            </Field>
            <Field label="Internal note" hint="Internal only. Not printed on the pass.">
              <input className={inputClass} maxLength={200} value={customNote} onChange={(e) => setCustomNote(e.target.value)} />
            </Field>
          </div>

          {error ? <ErrorNote>{error}</ErrorNote> : null}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-5">
            <div className="flex items-center gap-2">
              <span className={LABEL}>PDF format</span>
              <select className={`${inputClass} w-auto`} value={sheet} onChange={(e) => setSheet(e.target.value)}>
                <option value="card">One pass per page (100 x 180 mm)</option>
                <option value="a4">Two passes per A4 sheet</option>
              </select>
            </div>
            <button type="button" className={BTN_PRIMARY} disabled={submitting || totalPasses < 1} onClick={handleIssue}>
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Ticket className="h-3.5 w-3.5" />}
              {submitting ? 'Issuing...' : `Issue ${totalPasses} pass${totalPasses === 1 ? '' : 'es'}`}
            </button>
          </div>

          {result ? (
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-white">
                    {result.passes.length} pass{result.passes.length === 1 ? '' : 'es'} issued
                  </p>
                  <p className="mt-0.5 text-xs text-[#8A8F98]">Download the PDF to print, or copy the pass links.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className={BTN_SECONDARY} onClick={copyAllLinks}>
                    <Copy className="h-3.5 w-3.5" /> Copy all links
                  </button>
                  <button type="button" className={BTN_PRIMARY} onClick={downloadResult}>
                    <Download className="h-3.5 w-3.5" /> Download PDF
                  </button>
                </div>
              </div>
              <ul className="mt-4 grid max-h-64 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
                {result.passes.slice(0, 100).map((pass) => (
                  <li key={pass.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] px-3 py-2 text-xs">
                    <span className="truncate text-white">
                      #{String(pass.passNumber ?? 0).padStart(2, '0')} {pass.holderName || 'Anonymous'}
                    </span>
                    <span className="shrink-0 text-[#8A8F98]">{pass.shortCode}</span>
                  </li>
                ))}
              </ul>
              {result.passes.length > 100 ? (
                <p className="mt-2 text-xs text-[#8A8F98]">Showing the first 100. The PDF and history include all {result.passes.length}.</p>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>

      <PassDesigner
        event={event}
        design={design}
        onChange={setDesign}
        onSave={handleSaveDesign}
        onRevert={() => setDesign(savedDesign)}
        saving={designSaving}
        dirty={dirty}
        previewLayout={previewLayout}
        error={designError}
        coverBusy={coverBusy}
        onUploadCover={handleCoverUpload}
      />

      <IssuanceHistory event={event} sheet={sheet} refreshKey={historyKey} />
    </div>
  )
}
