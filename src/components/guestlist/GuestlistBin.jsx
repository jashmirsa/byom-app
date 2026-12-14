import { useMemo, useState } from 'react'
import { Check, Pencil, Save, Search, UserPlus, X } from 'lucide-react'
import DeleteButton from '../DeleteButton'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../../lib/classes'
import { dedupeBinByEmail, isOnRoster, PASS_TIERS } from '../../lib/guestlist'

function matchesSearch(contact, query) {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  return [contact.fullName, contact.email, contact.phone].some((value) => value.toLowerCase().includes(needle))
}

// Quick pick for the Add guest card. Clicking a guest fills the form; checkboxes batch-invite several at once.
export function GuestlistQuickPick({ bin, roster, onPick, onAddSelected, busy = false }) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState([])

  const savedGuests = useMemo(() => dedupeBinByEmail(bin), [bin])
  const visible = useMemo(() => savedGuests.filter((contact) => matchesSearch(contact, query)), [savedGuests, query])
  const selectable = selected.filter((id) => {
    const contact = bin.find((item) => item.id === id)
    return contact && !isOnRoster(contact, roster)
  })

  function toggle(id) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
  }

  function addSelected() {
    const contacts = selectable.map((id) => bin.find((item) => item.id === id)).filter(Boolean)
    onAddSelected(contacts)
    setSelected([])
  }

  if (!savedGuests.length) {
    return (
      <p className="rounded-xl border border-dashed border-white/15 px-4 py-3 text-xs text-zinc-400">
        Your Guestlist Bin is empty. Guests you add are saved here automatically.
      </p>
    )
  }

  return (
    <div className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">Quick pick from Guestlist Bin</span>
        <span className="text-[11px] text-zinc-500">{savedGuests.length} saved</span>
      </div>

      <label className="relative block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" strokeWidth={1.75} aria-hidden="true" />
        <input
          type="search"
          className={`${FIELD_INPUT} pl-9`}
          value={query}
          onChange={(change) => setQuery(change.target.value)}
          placeholder="Search saved guests"
          aria-label="Search saved guests"
        />
      </label>

      <ul className="max-h-56 space-y-1 overflow-y-auto pr-1">
        {visible.map((contact) => {
          const onRoster = isOnRoster(contact, roster)
          const checked = selected.includes(contact.id)
          return (
            <li key={contact.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-white/5">
              <input
                type="checkbox"
                className="h-4 w-4 accent-white"
                checked={checked}
                disabled={onRoster}
                onChange={() => toggle(contact.id)}
                aria-label={`Select ${contact.fullName}`}
              />
              <button type="button" onClick={() => onPick(contact)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-sm font-medium text-white">{contact.fullName}</span>
                <span className="block truncate text-xs text-zinc-400">
                  {contact.defaultTier}
                  {contact.email && ` · ${contact.email}`}
                </span>
              </button>
              {onRoster && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/30 bg-emerald-300/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                  <Check className="h-3 w-3" strokeWidth={2} aria-hidden="true" /> On roster
                </span>
              )}
            </li>
          )
        })}
        {!visible.length && <li className="px-2 py-2 text-xs text-zinc-500">No saved guests match that search.</li>}
      </ul>

      <button
        type="button"
        onClick={addSelected}
        disabled={!selectable.length || busy}
        className={`${BUTTON_GHOST} w-full justify-center`}
      >
        <UserPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        {busy ? 'Adding…' : `Add Selected to Gig${selectable.length ? ` (${selectable.length})` : ''}`}
      </button>
    </div>
  )
}

// Search, edit and delete saved guest contacts.
export function GuestlistBinManager({ bin, onSave, onDelete }) {
  const [query, setQuery] = useState('')
  const [editingId, setEditingId] = useState('')
  const [draft, setDraft] = useState(null)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')

  const visible = useMemo(() => bin.filter((contact) => matchesSearch(contact, query)), [bin, query])

  function startEdit(contact) {
    setError('')
    setEditingId(contact.id)
    setDraft({
      fullName: contact.fullName,
      email: contact.email,
      phone: contact.phone,
      defaultTier: contact.defaultTier,
      defaultPlusOnes: contact.defaultPlusOnes,
      notes: contact.notes,
    })
  }

  async function saveEdit(contact) {
    if (!draft.fullName.trim()) return setError('Name is required.')
    setBusyId(contact.id)
    setError('')
    try {
      await onSave(contact.id, draft)
      setEditingId('')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId('')
    }
  }

  async function remove(contact) {
    setBusyId(contact.id)
    setError('')
    try {
      await onDelete(contact.id)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId('')
    }
  }

  const updateDraft = (field) => (change) => setDraft((current) => ({ ...current, [field]: change.target.value }))

  return (
    <div className="space-y-4">
      <label className="relative block max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" strokeWidth={1.75} aria-hidden="true" />
        <input
          type="search"
          className={`${FIELD_INPUT} pl-9`}
          value={query}
          onChange={(change) => setQuery(change.target.value)}
          placeholder="Search name, email or handle"
          aria-label="Search Guestlist Bin"
        />
      </label>

      {error && <p className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-2 text-sm text-rose-200">{error}</p>}

      {!visible.length ? (
        <p className="rounded-2xl border border-dashed border-white/15 px-6 py-8 text-center text-sm text-zinc-400">
          {bin.length ? 'No saved guests match that search.' : 'No saved guests yet. Guests you add to a gig are saved here.'}
        </p>
      ) : (
        <ul className="divide-y divide-white/10">
          {visible.map((contact) => {
            const editing = editingId === contact.id
            return (
              <li key={contact.id} className="py-3">
                {editing ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input className={FIELD_INPUT} value={draft.fullName} onChange={updateDraft('fullName')} placeholder="Full name" aria-label="Full name" />
                    <input type="email" className={FIELD_INPUT} value={draft.email} onChange={updateDraft('email')} placeholder="Email" aria-label="Email" />
                    <input className={FIELD_INPUT} value={draft.phone} onChange={updateDraft('phone')} placeholder="Phone / handle" aria-label="Phone or handle" />
                    <select className={FIELD_INPUT} value={draft.defaultTier} onChange={updateDraft('defaultTier')} aria-label="Default tier">
                      {PASS_TIERS.map((tier) => (
                        <option key={tier} value={tier}>{tier}</option>
                      ))}
                    </select>
                    <input type="number" min="0" max={20} className={FIELD_INPUT} value={draft.defaultPlusOnes} onChange={updateDraft('defaultPlusOnes')} placeholder="Default +1s" aria-label="Default +1s" />
                    <input className={`${FIELD_INPUT} sm:col-span-2`} value={draft.notes} onChange={updateDraft('notes')} placeholder="Notes" aria-label="Notes" />
                    <div className="flex gap-2 sm:col-span-2">
                      <button type="button" onClick={() => saveEdit(contact)} disabled={busyId === contact.id} className={BUTTON_PRIMARY}>
                        <Save className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> Save
                      </button>
                      <button type="button" onClick={() => setEditingId('')} className={BUTTON_GHOST}>
                        <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">{contact.fullName}</p>
                      <p className="truncate text-xs text-zinc-400">
                        {contact.defaultTier}
                        {contact.email && ` · ${contact.email}`}
                        {contact.phone && ` · ${contact.phone}`}
                      </p>
                      {contact.notes && <p className="mt-0.5 truncate text-xs text-zinc-500">{contact.notes}</p>}
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => startEdit(contact)} className={`${BUTTON_GHOST} px-3 py-2 text-xs`}>
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" /> Edit
                      </button>
                      <DeleteButton label="Delete" onConfirm={() => remove(contact)} />
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
