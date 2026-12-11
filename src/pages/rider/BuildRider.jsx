import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Copy, Loader2, Plus, RotateCcw, Trash2 } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import ImageDropzone from '../../components/ImageDropzone'
import DeleteButton from '../../components/DeleteButton'
import SaveChangesButton from '../../components/SaveChangesButton'
import RiderCard from '../../components/rider/RiderCard'
import ScaledPreview from '../../components/rider/ScaledPreview'
import { useAuth } from '../../context/AuthContext'
import { useAccount } from '../../context/AccountContext'
import { useAppConfig } from '../../context/AppConfigContext'
import { useBooking } from '../../context/BookingContext'
import { useToast } from '../../context/ToastContext'
import { exportRiderPdf, exportRiderPng } from '../../lib/riderExport'
import {
  DEFAULT_RIDER_STYLE,
  HEADER_LAYOUTS,
  LOGO_ALIGNMENTS,
  LOGO_SIZES,
  RIDER_LOGO_OPTIONS,
  RIDER_PRESETS,
  createRiderDraft,
  deleteRider,
  duplicateRiderDraft,
  fetchRiders,
  normaliseRiderItems,
  resolveAccent,
  resolveRiderPreset,
  resolveRiderStyle,
  saveRider,
  snapshotFromGig,
} from '../../lib/riders'
import { newId } from '../../lib/sync'
import { BUTTON_GHOST, FIELD_INPUT } from '../../lib/classes'

const LABEL = 'text-[11px] font-semibold tracking-[0.14em] text-zinc-400 uppercase'
const PANEL = 'rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-6'
const SEGMENT_BASE = 'min-h-11 rounded-xl border px-3 py-2 text-sm font-medium transition'
const SEGMENT_ON = 'border-white bg-white text-zinc-950'
const SEGMENT_OFF = 'border-white/10 text-zinc-300 hover:bg-white/5'
const ICON_BUTTON = 'inline-flex h-11 w-11 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/5 hover:text-white disabled:opacity-30'
const EXPORT_OPTIONS = [
  { id: 'png2x', label: 'PNG 2x', hint: 'Quick sharing' },
  { id: 'png3x', label: 'PNG 3x', hint: 'Retina detail' },
  { id: 'pdf', label: 'PDF', hint: 'Email to promoters' },
]
const TABS = [
  { id: 'details', label: 'Details & Gig' },
  { id: 'hospitality', label: 'Hospitality' },
  { id: 'technical', label: 'Technical' },
  { id: 'style', label: 'Style & Brand' },
]
const SECTIONS = {
  hospitality: { key: 'hospitalityItems', title: 'Hospitality Rider', placeholder: 'e.g. Drinks' },
  technical: { key: 'technicalItems', title: 'Technical Rider', placeholder: 'e.g. Pioneer CDJ-3000' },
}

function upsertRider(list, rider) {
  return list.some((item) => item.id === rider.id)
    ? list.map((item) => (item.id === rider.id ? rider : item))
    : [rider, ...list]
}

function Segmented({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          onClick={() => onChange(option.id)}
          className={`${SEGMENT_BASE} ${value === option.id ? SEGMENT_ON : SEGMENT_OFF}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-white/10 px-4 py-3 text-sm text-zinc-200">
      {label}
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 accent-white"
      />
    </label>
  )
}

function ItemList({ items, placeholder, onAdd, onEdit, onMove, onRemove }) {
  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <div key={item.id} className="grid gap-2 rounded-xl border border-white/10 bg-zinc-950/60 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto]">
          <input
            value={item.label}
            onChange={(event) => onEdit(item.id, 'label', event.target.value)}
            placeholder={placeholder}
            aria-label="Item name"
            className={FIELD_INPUT}
          />
          <input
            value={item.detail}
            onChange={(event) => onEdit(item.id, 'detail', event.target.value)}
            placeholder="Details (optional)"
            aria-label="Item details"
            className={FIELD_INPUT}
          />
          <div className="flex items-center gap-1 sm:justify-end">
            <button type="button" onClick={() => onMove(index, -1)} disabled={index === 0} aria-label="Move up" className={ICON_BUTTON}>
              <ArrowUp className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => onMove(index, 1)} disabled={index === items.length - 1} aria-label="Move down" className={ICON_BUTTON}>
              <ArrowDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => onRemove(item.id)} aria-label="Remove item" className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-zinc-400 hover:bg-rose-400/10 hover:text-rose-200">
              <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>
      ))}
      <button type="button" onClick={onAdd} className={`${BUTTON_GHOST} inline-flex items-center gap-2`}>
        <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        Add item
      </button>
    </div>
  )
}

export default function BuildRider() {
  const { currentUser } = useAuth()
  const { brandKit } = useAccount()
  const { gigs } = useBooking()
  const { accentColor: appAccent } = useAppConfig()
  const { notify } = useToast()
  const userId = currentUser?.id

  const [riders, setRiders] = useState([])
  const [draft, setDraft] = useState(() => createRiderDraft())
  // JSON of the last saved version. Null means the draft has never been saved.
  const [savedSnapshot, setSavedSnapshot] = useState(null)
  const [saveStatus, setSaveStatus] = useState('idle')
  const [exporting, setExporting] = useState('')
  const [exportOpen, setExportOpen] = useState(false)
  const [activeTab, setActiveTab] = useState('details')
  const [previewCollapsed, setPreviewCollapsed] = useState(false)
  const cardRef = useRef(null)
  const [searchParams] = useSearchParams()
  const search = searchParams.toString()
  const requestedId = searchParams.get('id')
  const gigParam = searchParams.get('gigId')
  const startsNew = searchParams.get('new') === '1'
  // Last query string that was applied, so a later saved-list refresh does not undo the user's selection.
  const appliedSearchRef = useRef('')

  useEffect(() => {
    if (!userId) return
    let active = true
    fetchRiders(userId)
      .then((rows) => {
        if (!active) return
        setRiders(rows)
        if (!appliedSearchRef.current && rows.length) openRider(rows[0])
      })
      .catch((error) => notify(error.message || 'Could not load riders', 'error'))
    return () => {
      active = false
    }
  }, [userId, notify])

  useEffect(() => {
    if (!search || search === appliedSearchRef.current) return
    if (startsNew) {
      appliedSearchRef.current = search
      startDraft(createRiderDraft())
      return
    }
    if (gigParam) {
      const gig = gigs.find((item) => item.id === gigParam)
      if (gig) {
        appliedSearchRef.current = search
        startDraft(createRiderDraft({ gig, title: `${gig.eventName} rider` }))
      }
      return
    }
    const match = requestedId ? riders.find((rider) => rider.id === requestedId) : null
    if (match) {
      appliedSearchRef.current = search
      openRider(match)
    }
  }, [search, requestedId, gigParam, startsNew, riders, gigs])

  const dirty = savedSnapshot !== JSON.stringify(draft)
  const style = resolveRiderStyle(draft.styleConfig)
  const accent = resolveAccent(style, appAccent)
  const preset = resolveRiderPreset(style.preset)
  const logoSrc = style.logoOverride || brandKit.logo || ''
  const gigOptions = useMemo(
    () => [...(gigs ?? [])].sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [gigs],
  )
  const previewRider = useMemo(
    () => ({
      ...draft,
      hospitalityItems: normaliseRiderItems(draft.hospitalityItems),
      technicalItems: normaliseRiderItems(draft.technicalItems),
    }),
    [draft],
  )

  function openRider(rider) {
    setDraft(rider)
    setSavedSnapshot(JSON.stringify(rider))
    setSaveStatus('idle')
  }

  function startDraft(next) {
    setDraft(next)
    setSavedSnapshot(null)
    setSaveStatus('idle')
  }

  function updateDraft(patch) {
    setDraft((current) => ({ ...current, ...patch }))
  }

  function updateStyle(patch) {
    setDraft((current) => ({
      ...current,
      styleConfig: { ...resolveRiderStyle(current.styleConfig), ...patch },
    }))
  }

  function setSectionOn(sectionId, on) {
    const otherOn = sectionId === 'hospitality' ? draft.includeTechnical : draft.includeHospitality
    if (!on && !otherOn) {
      notify('Keep at least one rider section on', 'error')
      return
    }
    updateDraft(sectionId === 'hospitality' ? { includeHospitality: on } : { includeTechnical: on })
  }

  function linkGig(gigId) {
    if (!gigId) {
      updateDraft({ gigId: '', gigSnapshot: {} })
      return
    }
    const gig = gigs.find((item) => item.id === gigId)
    if (gig) updateDraft({ gigId: gig.id, gigSnapshot: snapshotFromGig(gig) })
  }

  function refreshGigDetails() {
    const gig = gigs.find((item) => item.id === draft.gigId)
    if (gig) updateDraft({ gigSnapshot: snapshotFromGig(gig) })
  }

  function updateItems(sectionId, update) {
    const { key } = SECTIONS[sectionId]
    setDraft((current) => ({ ...current, [key]: update(current[key]) }))
  }

  function addItem(sectionId) {
    updateItems(sectionId, (items) => [...items, { id: newId(), label: '', detail: '' }])
  }

  function editItem(sectionId, id, field, value) {
    updateItems(sectionId, (items) => items.map((item) => (item.id === id ? { ...item, [field]: value } : item)))
  }

  function removeItem(sectionId, id) {
    updateItems(sectionId, (items) => items.filter((item) => item.id !== id))
  }

  function moveItem(sectionId, index, direction) {
    updateItems(sectionId, (items) => {
      const target = index + direction
      if (target < 0 || target >= items.length) return items
      const next = [...items]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  async function handleSave() {
    if (!userId) return
    setSaveStatus('saving')
    try {
      const saved = await saveRider(userId, draft)
      setRiders((list) => upsertRider(list, saved))
      openRider(saved)
      setSaveStatus('saved')
      notify('Rider saved')
    } catch (error) {
      setSaveStatus('idle')
      notify(error.message || 'Could not save rider', 'error')
    }
  }

  async function handleDelete() {
    try {
      await deleteRider(draft.id)
      const rest = riders.filter((item) => item.id !== draft.id)
      setRiders(rest)
      if (rest.length) openRider(rest[0])
      else startDraft(createRiderDraft())
      notify('Rider deleted')
    } catch (error) {
      notify(error.message || 'Could not delete rider', 'error')
    }
  }

  async function runExport(kind) {
    setExportOpen(false)
    if (!cardRef.current) return
    setExporting(kind)
    try {
      if (kind === 'pdf') await exportRiderPdf(cardRef.current, draft.title)
      else await exportRiderPng(cardRef.current, draft.title, kind === 'png3x' ? 3 : 2)
      notify('Rider exported')
    } catch {
      notify('Export failed. Try again.', 'error')
    } finally {
      setExporting('')
    }
  }

  const isSaved = savedSnapshot !== null
  const statusText = dirty ? 'Unsaved changes' : isSaved ? 'All changes saved' : 'Not saved yet'

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My Rider"
        title="Build Rider"
        description="Create hospitality and technical riders for your gigs, then export them as branded cards."
        actions={
          <Link to="/rider/all" className={`${BUTTON_GHOST} inline-flex items-center`}>
            All riders
          </Link>
        }
      />

      <div className="sticky top-3 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-zinc-950/95 p-3 backdrop-blur">
        <div className="min-w-0 flex-1 basis-40">
          <p className="truncate text-sm font-semibold text-zinc-100">{draft.title || 'Untitled rider'}</p>
          <p className="text-xs text-zinc-500">{statusText}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((open) => !open)}
              disabled={Boolean(exporting)}
              aria-haspopup="menu"
              aria-expanded={exportOpen}
              className={`${BUTTON_GHOST} inline-flex min-h-11 items-center gap-2 disabled:opacity-60`}
            >
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" /> : null}
              Export
              <ChevronDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
            {exportOpen && (
              <div role="menu" className="absolute right-0 z-20 mt-2 w-56 overflow-hidden rounded-xl border border-white/10 bg-zinc-950 shadow-2xl">
                {EXPORT_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    role="menuitem"
                    onClick={() => runExport(option.id)}
                    className="flex min-h-11 w-full flex-col items-start justify-center px-4 py-3 text-left hover:bg-white/5"
                  >
                    <span className="text-sm font-semibold text-zinc-100">{option.label}</span>
                    <span className="text-xs text-zinc-500">{option.hint}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <SaveChangesButton status={saveStatus} dirty={dirty || !isSaved} onClick={handleSave} />
        </div>
      </div>

      <section className={PANEL}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className={LABEL}>Live preview</p>
          <button
            type="button"
            onClick={() => setPreviewCollapsed((value) => !value)}
            aria-expanded={!previewCollapsed}
            className={`${BUTTON_GHOST} inline-flex min-h-11 items-center gap-2 text-xs`}
          >
            {previewCollapsed ? <ChevronDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> : <ChevronUp className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
            {previewCollapsed ? 'Expand preview' : 'Collapse preview'}
          </button>
        </div>
        <ScaledPreview collapsed={previewCollapsed}>
          <RiderCard
            cardRef={cardRef}
            rider={previewRider}
            brand={brandKit}
            logoSrc={logoSrc}
            accent={accent}
            preset={preset}
            style={style}
          />
        </ScaledPreview>
      </section>

      <section className={`${PANEL} flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between`}>
        <div className="flex min-w-0 flex-1 flex-wrap gap-2">
          {riders.length === 0 && !isSaved && <span className="text-sm text-zinc-400">No saved riders yet.</span>}
          {riders.map((rider) => (
            <button
              key={rider.id}
              type="button"
              onClick={() => openRider(rider)}
              className={`${SEGMENT_BASE} max-w-[14rem] truncate ${rider.id === draft.id ? SEGMENT_ON : SEGMENT_OFF}`}
            >
              {rider.title}
            </button>
          ))}
          {!isSaved && riders.length > 0 && (
            <span className="rounded-xl border border-dashed border-white/20 px-3 py-2 text-sm text-zinc-400">{draft.title} (unsaved)</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => startDraft(createRiderDraft())} className={`${BUTTON_GHOST} inline-flex min-h-11 items-center gap-2`}>
            <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            New rider
          </button>
          <button type="button" onClick={() => startDraft(duplicateRiderDraft(draft))} className={`${BUTTON_GHOST} inline-flex min-h-11 items-center gap-2`}>
            <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Duplicate
          </button>
          {isSaved && <DeleteButton label="Delete rider" onConfirm={handleDelete} />}
        </div>
      </section>

      <div role="tablist" aria-label="Rider editor sections" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            id={`rider-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls="rider-tabpanel"
            onClick={() => setActiveTab(tab.id)}
            className={`${SEGMENT_BASE} shrink-0 whitespace-nowrap ${activeTab === tab.id ? SEGMENT_ON : SEGMENT_OFF}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <section id="rider-tabpanel" role="tabpanel" aria-labelledby={`rider-tab-${activeTab}`} className={`${PANEL} space-y-6`}>
        {activeTab === 'details' && (
          <>
            <div>
              <label className={LABEL} htmlFor="rider-title">Rider title</label>
              <input id="rider-title" value={draft.title} onChange={(event) => updateDraft({ title: event.target.value })} maxLength={120} className={`${FIELD_INPUT} mt-2`} />
            </div>
            <div>
              <label className={LABEL} htmlFor="rider-gig">Linked gig</label>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <select id="rider-gig" value={draft.gigId} onChange={(event) => linkGig(event.target.value)} className={`${FIELD_INPUT} min-w-0 flex-1`}>
                  <option value="">Standalone master template</option>
                  {draft.gigId && !gigOptions.some((gig) => gig.id === draft.gigId) && (
                    <option value={draft.gigId}>{draft.gigSnapshot.eventName || 'Linked gig'}</option>
                  )}
                  {gigOptions.map((gig) => (
                    <option key={gig.id} value={gig.id}>
                      {gig.eventName || 'Untitled gig'}{gig.date ? ` Â· ${gig.date}` : ''}
                    </option>
                  ))}
                </select>
                {draft.gigId && gigOptions.some((gig) => gig.id === draft.gigId) && (
                  <button type="button" onClick={refreshGigDetails} className={`${BUTTON_GHOST} inline-flex min-h-11 items-center justify-center gap-2`}>
                    <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    Refresh from gig
                  </button>
                )}
              </div>
              <p className="mt-2 text-xs text-zinc-500">Event name, date, venue, city and set time are copied from the gig onto this rider.</p>
            </div>
            <div className="space-y-3">
              <h2 className={LABEL}>Show on card</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <Toggle label="Gig details" checked={style.showMeta} onChange={(showMeta) => updateStyle({ showMeta })} />
                <Toggle label="Contact info" checked={style.showContact} onChange={(showContact) => updateStyle({ showContact })} />
                <Toggle label="Footer branding" checked={style.showFooter} onChange={(showFooter) => updateStyle({ showFooter })} />
              </div>
            </div>
          </>
        )}

        {activeTab === 'hospitality' && (
          <>
            <Toggle label="Hospitality rider" checked={draft.includeHospitality} onChange={(on) => setSectionOn('hospitality', on)} />
            {draft.includeHospitality ? (
              <div className="space-y-3">
                <h2 className={LABEL}>Hospitality items</h2>
                <ItemList
                  items={draft.hospitalityItems}
                  placeholder={SECTIONS.hospitality.placeholder}
                  onAdd={() => addItem('hospitality')}
                  onEdit={(id, field, value) => editItem('hospitality', id, field, value)}
                  onMove={(index, direction) => moveItem('hospitality', index, direction)}
                  onRemove={(id) => removeItem('hospitality', id)}
                />
              </div>
            ) : (
              <p className="text-sm text-zinc-500">Turn on the hospitality rider to add items.</p>
            )}
          </>
        )}

        {activeTab === 'technical' && (
          <>
            <Toggle label="Technical rider" checked={draft.includeTechnical} onChange={(on) => setSectionOn('technical', on)} />
            {draft.includeTechnical ? (
              <div className="space-y-3">
                <h2 className={LABEL}>Technical items</h2>
                <ItemList
                  items={draft.technicalItems}
                  placeholder={SECTIONS.technical.placeholder}
                  onAdd={() => addItem('technical')}
                  onEdit={(id, field, value) => editItem('technical', id, field, value)}
                  onMove={(index, direction) => moveItem('technical', index, direction)}
                  onRemove={(id) => removeItem('technical', id)}
                />
              </div>
            ) : (
              <p className="text-sm text-zinc-500">Turn on the technical rider to add DJ booth, mixer and power details.</p>
            )}
          </>
        )}

        {activeTab === 'style' && (
          <>
            <div className="space-y-3">
              <h2 className={LABEL}>Card style</h2>
              <Segmented options={RIDER_PRESETS} value={style.preset} onChange={(preset) => updateStyle({ preset })} />
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-3">
                <h2 className={LABEL}>Accent colour</h2>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="color"
                    value={accent}
                    onChange={(event) => updateStyle({ accent: event.target.value })}
                    aria-label="Accent colour"
                    className="h-11 w-14 cursor-pointer rounded-lg border border-white/10 bg-transparent"
                  />
                  <button type="button" onClick={() => updateStyle({ accent: DEFAULT_RIDER_STYLE.accent })} disabled={!style.accent} className={`${BUTTON_GHOST} min-h-11 disabled:opacity-40`}>
                    Use app accent
                  </button>
                </div>
              </div>
              <div className="space-y-3">
                <h2 className={LABEL}>Header layout</h2>
                <Segmented options={HEADER_LAYOUTS} value={style.headerLayout} onChange={(headerLayout) => updateStyle({ headerLayout })} />
              </div>
              <div className="space-y-3">
                <h2 className={LABEL}>Logo alignment</h2>
                <Segmented options={LOGO_ALIGNMENTS} value={style.logoAlign} onChange={(logoAlign) => updateStyle({ logoAlign })} />
              </div>
              <div className="space-y-3">
                <h2 className={LABEL}>Logo size</h2>
                <Segmented options={LOGO_SIZES} value={style.logoSize} onChange={(logoSize) => updateStyle({ logoSize })} />
              </div>
            </div>
            <div className="space-y-3">
              <h2 className={LABEL}>Logo override</h2>
              <p className="text-xs text-zinc-500">Leave empty to use your Brand Kit logo.</p>
              <ImageDropzone
                label="Upload rider logo"
                hint="PNG, JPG or WebP"
                value={style.logoOverride}
                onChange={(logoOverride) => updateStyle({ logoOverride })}
                options={RIDER_LOGO_OPTIONS}
                compact
              />
              {style.logoOverride && (
                <button type="button" onClick={() => updateStyle({ logoOverride: '' })} className={`${BUTTON_GHOST} min-h-11`}>
                  Use Brand Kit logo
                </button>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
