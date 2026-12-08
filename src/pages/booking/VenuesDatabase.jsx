import { useMemo, useState } from 'react'
import { Mail, Pencil, Phone, Plus, Search } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import ByomTipPill from '../../components/ByomTipPill'
import ContactForm from '../../components/ContactForm'
import DeleteButton from '../../components/DeleteButton'
import Modal from '../../components/Modal'
import PageHeader from '../../components/PageHeader'
import SaveChangesButton from '../../components/SaveChangesButton'
import Segmented from '../../components/Segmented'
import { useBooking } from '../../context/BookingContext'
import { useToast } from '../../context/ToastContext'
import { useSaveAction } from '../../hooks/useSaveAction'
import { CONTACT_TYPES, isPromoter, toTelHref } from '../../lib/bookings'
import { getGuideHref } from '../../data/helpGuidesData'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../../lib/classes'

const TYPE_FILTERS = ['All', ...CONTACT_TYPES]
const VIEW_OPTIONS = [
  { value: 'organizer', label: 'By Organizer' },
  { value: 'grid', label: 'All Grid' },
]
const ICON_BUTTON =
  'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition hover:bg-white/20'

const byName = (a, b) => a.name.localeCompare(b.name)

function EditButton({ label, onClick }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={ICON_BUTTON}>
      <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
    </button>
  )
}

function LinkedPill({ label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-300 transition hover:border-white/30 hover:bg-white/15 hover:text-white"
    >
      {label}
    </button>
  )
}

// Clicking a pill focuses the directory on that linked record.
function LinkBadges({ contact, byId, onFocus }) {
  const linked = (isPromoter(contact) ? contact.linkedVenueIds : contact.linkedPromoterIds)
    .map((id) => byId.get(id))
    .filter(Boolean)
  if (linked.length === 0) return null
  const prefix = isPromoter(contact) ? 'Venue' : 'Organizer'
  return (
    <div className="flex flex-wrap gap-1.5">
      {linked.map((item) => (
        <LinkedPill key={item.id} label={`${prefix}: ${item.name}`} onClick={() => onFocus(item.id)} />
      ))}
    </div>
  )
}

function ContactCard({ contact, byId, onFocus, onDelete, onEdit }) {
  return (
    <article className="glass flex flex-col gap-4 rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold text-white">{contact.name}</h3>
          <p className="mt-1 text-xs tracking-[0.12em] text-zinc-400 uppercase">
            {contact.type} · {contact.city}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-xs text-zinc-200">
            {contact.pastBookings} past {contact.pastBookings === 1 ? 'booking' : 'bookings'}
          </span>
          <EditButton label={`Edit ${contact.name}`} onClick={() => onEdit(contact)} />
          <DeleteButton label={`Delete ${contact.name}`} onConfirm={() => onDelete(contact)} />
        </div>
      </div>

      <p className="text-sm text-zinc-300">{contact.notes || 'No notes yet'}</p>

      <LinkBadges contact={contact} byId={byId} onFocus={onFocus} />

      <div className="mt-auto flex flex-wrap gap-2">
        {contact.phone && (
          <a href={toTelHref(contact.phone)} className={BUTTON_GHOST}>
            <Phone className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Call
          </a>
        )}
        {contact.email && (
          <a href={`mailto:${contact.email}`} className={BUTTON_GHOST}>
            <Mail className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Email
          </a>
        )}
      </div>
    </article>
  )
}

function VenueRow({ venue, byId, onFocus, onDelete, onEdit }) {
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">{venue.name}</p>
        <p className="mt-0.5 text-xs text-zinc-400">
          {venue.type} · {venue.city} · {venue.pastBookings} past
        </p>
        <div className="mt-2">
          <LinkBadges contact={venue} byId={byId} onFocus={onFocus} />
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        {venue.phone && (
          <a href={toTelHref(venue.phone)} aria-label={`Call ${venue.name}`} className={ICON_BUTTON}>
            <Phone className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </a>
        )}
        {venue.email && (
          <a href={`mailto:${venue.email}`} aria-label={`Email ${venue.name}`} className={ICON_BUTTON}>
            <Mail className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </a>
        )}
        <EditButton label={`Edit ${venue.name}`} onClick={() => onEdit(venue)} />
        <DeleteButton label={`Delete ${venue.name}`} onConfirm={() => onDelete(venue)} />
      </div>
    </li>
  )
}

function OrganizerGroup({ promoter, venues, byId, onFocus, onDelete, onEdit }) {
  return (
    <section className="glass flex flex-col gap-4 rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold text-white">{promoter.name}</h3>
          <p className="mt-1 text-xs tracking-[0.12em] text-zinc-400 uppercase">Organizer · {promoter.city}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-xs text-zinc-200">
            {promoter.pastBookings} total {promoter.pastBookings === 1 ? 'booking' : 'bookings'}
          </span>
          <EditButton label={`Edit ${promoter.name}`} onClick={() => onEdit(promoter)} />
          <DeleteButton label={`Delete ${promoter.name}`} onConfirm={() => onDelete(promoter)} />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {promoter.phone && (
          <a href={toTelHref(promoter.phone)} className={BUTTON_GHOST}>
            <Phone className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Call
          </a>
        )}
        {promoter.email && (
          <a href={`mailto:${promoter.email}`} className={BUTTON_GHOST}>
            <Mail className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Email
          </a>
        )}
      </div>

      <LinkBadges contact={promoter} byId={byId} onFocus={onFocus} />

      <div>
        <p className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-zinc-400 uppercase">
          Linked venues ({venues.length})
        </p>
        {venues.length === 0 ? (
          <p className="text-sm text-zinc-400">No venues linked yet</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {venues.map((venue) => (
              <VenueRow key={venue.id} venue={venue} byId={byId} onFocus={onFocus} onDelete={onDelete} onEdit={onEdit} />
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

export default function VenuesDatabase() {
  const navigate = useNavigate()
  const { contacts, addContact, updateContact, saveContacts, deleteContact } = useBooking()
  const { notify } = useToast()
  const saveAction = useSaveAction(saveContacts, true)
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('All')
  const [view, setView] = useState('organizer')
  const [focusId, setFocusId] = useState(null)
  const [isAdding, setIsAdding] = useState(false)
  const [editing, setEditing] = useState(null)
  const [isSaving, setIsSaving] = useState(false)

  const byId = useMemo(() => new Map(contacts.map((contact) => [contact.id, contact])), [contacts])
  const focused = focusId ? byId.get(focusId) ?? null : null

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return contacts.filter((contact) => {
      if (typeFilter !== 'All' && contact.type !== typeFilter) return false
      if (!needle) return true
      return [contact.name, contact.city, contact.type, contact.notes]
        .filter(Boolean)
        .some((field) => field.toLowerCase().includes(needle))
    })
  }, [contacts, query, typeFilter])

  const visible = useMemo(() => {
    if (!focused) return filtered
    const related = new Set([focused.id, ...(isPromoter(focused) ? focused.linkedVenueIds : focused.linkedPromoterIds)])
    return filtered.filter((contact) => related.has(contact.id))
  }, [filtered, focused])

  // Each venue sits under its first visible organizer; the rest fall into Independent Venues.
  const { groups, independent } = useMemo(() => {
    const promoters = visible.filter((contact) => isPromoter(contact)).sort(byName)
    const venues = visible.filter((contact) => !isPromoter(contact))
    const placed = new Set()
    const groups = promoters.map((promoter) => {
      const linked = venues
        .filter((venue) => !placed.has(venue.id) && promoter.linkedVenueIds.includes(venue.id))
        .sort(byName)
      linked.forEach((venue) => placed.add(venue.id))
      return { promoter, venues: linked }
    })
    return { groups, independent: venues.filter((venue) => !placed.has(venue.id)).sort(byName) }
  }, [visible])

  const removeContact = async (contact) => {
    const result = await deleteContact(contact.id)
    if (!result.ok) {
      notify(`${contact.name} not removed: ${result.error}`, 'error')
      return
    }
    notify(`${contact.name} removed from your directory`)
  }

  const handleAdd = async (values) => {
    setIsSaving(true)
    const result = await addContact(values)
    setIsSaving(false)
    if (!result.ok) {
      notify(`${values.name} not saved: ${result.error}`, 'error')
      return
    }
    setIsAdding(false)
    notify(`${values.name} added to your directory`)
  }

  const handleSave = async (values) => {
    setIsSaving(true)
    const result = await updateContact(editing.id, values)
    setIsSaving(false)
    if (!result.ok) {
      notify(`${values.name} not saved: ${result.error}`, 'error')
      return
    }
    setEditing(null)
    notify(`${values.name} updated`)
  }

  return (
    <>
      <ByomTipPill
        guideId="venues-crm"
        tip="Set a follow-up date on every venue. Pitch 3 to 5 weeks before the event for the best response."
        onOpenHelp={(id) => navigate(getGuideHref(id))}
      />
      <PageHeader
        eyebrow="Booking Planner"
        title="Venue & Promoter Database"
        description="Clubs, festivals and promoters you book with. Call or email in one tap."
        actions={
          <div className="flex flex-wrap gap-2">
            <SaveChangesButton status={saveAction.status} dirty={true} onClick={saveAction.run} />
            <button type="button" onClick={() => setIsAdding(true)} className={BUTTON_PRIMARY}>
              <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Add contact
            </button>
          </div>
        }
      />

      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <label className="relative w-full lg:max-w-sm">
          <span className="sr-only">Search contacts</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name, city or notes"
            className={`${FIELD_INPUT} pl-9`}
          />
        </label>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by type">
          {TYPE_FILTERS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={typeFilter === option}
              onClick={() => setTypeFilter(option)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                typeFilter === option
                  ? 'border-white bg-white text-zinc-950'
                  : 'border-white/20 bg-white/10 text-zinc-200 hover:bg-white/20'
              }`}
            >
              {option}
            </button>
          ))}
          <Segmented label="Directory view" options={VIEW_OPTIONS} value={view} onChange={setView} />
        </div>
      </div>

      {focused && (
        <div className="mb-4 flex flex-wrap items-center gap-3 text-xs text-zinc-300">
          <span>Showing {focused.name} and linked records</span>
          <button
            type="button"
            onClick={() => setFocusId(null)}
            className="rounded-full border border-white/20 bg-white/10 px-3 py-1 font-medium text-white transition hover:bg-white/20"
          >
            Clear filter
          </button>
        </div>
      )}

      {visible.length === 0 ? (
        <p className="rounded-2xl border border-white/15 bg-white/5 p-6 text-sm text-zinc-300">No contacts match your search.</p>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((contact) => (
            <ContactCard key={contact.id} contact={contact} byId={byId} onFocus={setFocusId} onDelete={removeContact} onEdit={setEditing} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {groups.length > 0 && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {groups.map(({ promoter, venues }) => (
                <OrganizerGroup key={promoter.id} promoter={promoter} venues={venues} byId={byId} onFocus={setFocusId} onDelete={removeContact} onEdit={setEditing} />
              ))}
            </div>
          )}
          {independent.length > 0 && (
            <section className="flex flex-col gap-4">
              <h3 className="text-xs font-medium tracking-[0.2em] text-zinc-500 uppercase">Independent Venues</h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {independent.map((venue) => (
                  <ContactCard key={venue.id} contact={venue} byId={byId} onFocus={setFocusId} onDelete={removeContact} onEdit={setEditing} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {isAdding && (
        <Modal title="Add contact" onClose={() => setIsAdding(false)}>
          <ContactForm contacts={contacts} isSaving={isSaving} onSubmit={handleAdd} onCancel={() => setIsAdding(false)} />
        </Modal>
      )}

      {editing && (
        <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <ContactForm
            contacts={contacts}
            initial={editing}
            isSaving={isSaving}
            submitLabel="Save Changes"
            onSubmit={handleSave}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}
    </>
  )
}
