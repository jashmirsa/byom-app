import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, Database, Plus, Search, Send } from 'lucide-react'
import Modal from '../../components/Modal'
import DeleteButton from '../../components/DeleteButton'
import PageHeader from '../../components/PageHeader'
import Segmented from '../../components/Segmented'
import TextField from '../../components/TextField'
import CuratedDirectory from '../../components/CuratedDirectory'
import { useAdmin } from '../../context/AdminContext'
import { useBooking } from '../../context/BookingContext'
import { useNetworking } from '../../context/NetworkingContext'
import { useToast } from '../../context/ToastContext'
import { EMPTY_CONTACT, isPromoter, validateContact } from '../../lib/bookings'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../../lib/classes'
import { VENUE_FILTERS, VENUE_STATUSES, VENUE_TYPES } from '../../lib/networking'

const VIEW_OPTIONS = [
  { value: 'board', label: 'Board' },
  { value: 'table', label: 'Table' },
]
const FILTER_OPTIONS = VENUE_FILTERS.map((value) => ({ value, label: value }))
const EMPTY_VENUE = {
  name: '',
  city: '',
  type: 'Club',
  capacity: '',
  email: '',
  phone: '',
  instagram: '',
  status: 'To Scout',
  notes: '',
}
const STATUS_OPTIONS = VENUE_STATUSES.map((status) => ({ value: status, label: status }))

// The database only knows Club, Festival, and Promoter, so venue types map onto those.
const toDatabaseType = (venueType) => (venueType === 'Festival' ? 'Festival' : 'Club')

function VenueCard({ venue, saved, onSave, onDraft, onStatus, onDelete }) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-4">
      <div>
        <h3 className="text-sm font-semibold text-white">{venue.name}</h3>
        <p className="mt-0.5 text-xs text-zinc-400">
          {venue.city} · {venue.type}
          {venue.capacity ? ` · ${venue.capacity} cap` : ''}
        </p>
      </div>
      {venue.notes && <p className="text-xs text-zinc-300">{venue.notes}</p>}
      <select
        aria-label={`Status for ${venue.name}`}
        value={venue.status}
        onChange={(event) => onStatus(event.target.value)}
        className={FIELD_INPUT}
      >
        {VENUE_STATUSES.map((status) => (
          <option key={status} value={status}>
            {status}
          </option>
        ))}
      </select>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onDraft} className={BUTTON_GHOST}>
          <Send className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          Draft pitch
        </button>
        <button type="button" onClick={onSave} disabled={saved} className={BUTTON_GHOST}>
          {saved ? (
            <Check className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Database className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          )}
          {saved ? 'In database' : 'Save to database'}
        </button>
        <DeleteButton label={`Delete ${venue.name}`} onConfirm={onDelete} />
      </div>
    </article>
  )
}

function AddVenueModal({ onSubmit, onClose }) {
  const [form, setForm] = useState(EMPTY_VENUE)
  const [errors, setErrors] = useState({})

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const handleSubmit = (event) => {
    event.preventDefault()
    const nextErrors = validateContact(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    onSubmit({
      ...form,
      name: form.name.trim(),
      city: form.city.trim(),
      capacity: Number(form.capacity) || 0,
    })
  }

  return (
    <Modal title="Add scouted venue" onClose={onClose}>
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <TextField label="Venue name" value={form.name} onChange={set('name')} error={errors.name} />
        <TextField label="City" value={form.city} onChange={set('city')} error={errors.city} />
        <TextField label="Type" value={form.type} onChange={set('type')} options={VENUE_TYPES} />
        <TextField label="Capacity" type="number" value={form.capacity} onChange={set('capacity')} />
        <TextField label="Email" type="email" value={form.email} onChange={set('email')} />
        <TextField label="Phone" value={form.phone} onChange={set('phone')} />
        <TextField label="Instagram" value={form.instagram} onChange={set('instagram')} />
        <TextField label="Status" value={form.status} onChange={set('status')} options={VENUE_STATUSES} />
        <TextField label="Notes" value={form.notes} onChange={set('notes')} rows={3} wide />
        <div className="flex justify-end gap-3 md:col-span-2">
          <button type="button" onClick={onClose} className={BUTTON_GHOST}>
            Cancel
          </button>
          <button type="submit" className={BUTTON_PRIMARY}>
            Add venue
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default function FindVenues() {
  const navigate = useNavigate()
  const { notify } = useToast()
  const { contacts, addContact, deleteContact } = useBooking()
  const { scoutedVenues, addVenue, setVenueStatus, deleteVenue } = useNetworking()
  const { featuredVenues } = useAdmin()
  const [view, setView] = useState('board')
  const [typeFilter, setTypeFilter] = useState('All')
  const [query, setQuery] = useState('')
  const [isAdding, setIsAdding] = useState(false)

  const savedNames = useMemo(() => new Set(contacts.map((contact) => contact.name.trim().toLowerCase())), [contacts])
  const isSaved = (venue) => savedNames.has(venue.name.trim().toLowerCase())

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return scoutedVenues.filter((venue) => {
      if (typeFilter !== 'All' && venue.type !== typeFilter) return false
      if (!needle) return true
      return [venue.name, venue.city, venue.type].some((field) => field.toLowerCase().includes(needle))
    })
  }, [scoutedVenues, query, typeFilter])

  const columns = useMemo(
    () => VENUE_STATUSES.map((status) => ({ status, venues: visible.filter((venue) => venue.status === status) })),
    [visible],
  )

  const saveToDatabase = async (venue) => {
    if (isSaved(venue)) {
      notify(`${venue.name} is already in the database`, 'info')
      return
    }
    const result = await addContact({
      ...EMPTY_CONTACT,
      name: venue.name,
      type: toDatabaseType(venue.type),
      city: venue.city,
      phone: venue.phone,
      email: venue.email,
      notes: venue.notes,
    })
    if (!result.ok) {
      notify(`${venue.name} not saved: ${result.error}`, 'error')
      return
    }
    notify(`${venue.name} saved to Venue & Promoter Database`)
  }

  // Removing a scouted venue also removes its database copy so the Venues on file count drops.
  const removeVenue = (venue) => {
    const saved = contacts.find(
      (contact) => !isPromoter(contact) && contact.name.trim().toLowerCase() === venue.name.trim().toLowerCase(),
    )
    if (saved) deleteContact(saved.id)
    deleteVenue(venue.id)
    notify(`${venue.name} removed from your venues`)
  }

  const draftPitch = (venue) =>
    navigate('/networking/draft-pitch', {
      state: {
        pitchType: 'venue',
        recipient: { name: '', email: venue.email, company: venue.name, kind: 'venue', id: venue.id },
      },
    })

  const handleAdd = (values) => {
    addVenue(values)
    setIsAdding(false)
    notify(`${values.name} added to scouted venues`)
  }

  return (
    <>
      <PageHeader
        eyebrow="Networking"
        title="Find Venues"
        description="Scout venues across cities, track conversations, and save the strong leads to your database."
        actions={
          <button type="button" onClick={() => setIsAdding(true)} className={BUTTON_PRIMARY}>
            <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Add venue
          </button>
        }
      />

      <CuratedDirectory title="Featured venues" items={featuredVenues} emptyText="No featured venues yet." />

      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <label className="relative w-full lg:max-w-sm">
          <span className="sr-only">Search venues</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, city, or type"
            className={`${FIELD_INPUT} pl-9`}
          />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <Segmented label="Filter by type" options={FILTER_OPTIONS} value={typeFilter} onChange={setTypeFilter} />
          <Segmented label="Venue view" options={VIEW_OPTIONS} value={view} onChange={setView} />
        </div>
      </div>

      {view === 'board' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {columns.map(({ status, venues }) => (
            <section key={status} className="glass flex flex-col gap-3 rounded-2xl p-4">
              <header className="flex items-center justify-between">
                <h2 className="text-xs font-semibold tracking-[0.14em] text-zinc-300 uppercase">{status}</h2>
                <span className="text-xs text-zinc-500">{venues.length}</span>
              </header>
              {venues.length === 0 ? (
                <p className="text-xs text-zinc-500">No venues here</p>
              ) : (
                venues.map((venue) => (
                  <VenueCard
                    key={venue.id}
                    venue={venue}
                    saved={isSaved(venue)}
                    onSave={() => saveToDatabase(venue)}
                    onDraft={() => draftPitch(venue)}
                    onStatus={(next) => setVenueStatus(venue.id, next)}
                    onDelete={() => removeVenue(venue)}
                  />
                ))
              )}
            </section>
          ))}
        </div>
      ) : (
        <div className="glass overflow-x-auto rounded-2xl">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs tracking-[0.12em] text-zinc-400 uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Venue</th>
                <th className="px-4 py-3 font-medium">City</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Capacity</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((venue) => (
                <tr key={venue.id} className="border-b border-white/5 last:border-0">
                  <td className="px-4 py-3 font-medium text-white">{venue.name}</td>
                  <td className="px-4 py-3 text-zinc-300">{venue.city}</td>
                  <td className="px-4 py-3 text-zinc-300">{venue.type}</td>
                  <td className="px-4 py-3 text-zinc-300">{venue.capacity || '—'}</td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Status for ${venue.name}`}
                      value={venue.status}
                      onChange={(event) => setVenueStatus(venue.id, event.target.value)}
                      className={FIELD_INPUT}
                    >
                      {STATUS_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => draftPitch(venue)} className={BUTTON_GHOST}>
                        <Send className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        Pitch
                      </button>
                      <button
                        type="button"
                        onClick={() => saveToDatabase(venue)}
                        disabled={isSaved(venue)}
                        className={BUTTON_GHOST}
                      >
                        {isSaved(venue) ? 'Saved' : 'Save'}
                      </button>
                      <DeleteButton label={`Delete ${venue.name}`} onConfirm={() => removeVenue(venue)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {visible.length === 0 && <p className="p-6 text-sm text-zinc-400">No venues match your filters.</p>}
        </div>
      )}

      {isAdding && <AddVenueModal onSubmit={handleAdd} onClose={() => setIsAdding(false)} />}
    </>
  )
}
