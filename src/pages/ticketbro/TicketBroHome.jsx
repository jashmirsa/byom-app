import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarDays, MapPin, Plus, Ticket } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import Modal from '../../components/Modal'
import { createEvent, fetchEvents } from '../../lib/ticketbro/data'
import { slugify } from '../../lib/ticketbro/money'
import { BTN_PRIMARY, BTN_SECONDARY, ErrorNote, EmptyState, Field, INPUT, PANEL, PageTitle, StatusPill } from './components/TicketBroUi'

export function formatEventDate(iso) {
  if (!iso) return 'Date TBC'
  return new Date(iso).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })
}

function CreateEventModal({ userId, onClose }) {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const updateTitle = (value) => {
    setTitle(value)
    if (!slugTouched) setSlug(slugify(value))
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!title.trim()) return setError('Give your event a name.')
    if (!slug) return setError('Choose a custom URL slug.')
    setSaving(true)
    setError('')
    try {
      const created = await createEvent(userId, { title: title.trim(), slug })
      navigate(`/ticketbro/events/${created.id}/overview`)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal
      title="Create event"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={BTN_SECONDARY}>Cancel</button>
          <button type="submit" form="ticketbro-create-event" disabled={saving} className={BTN_PRIMARY}>
            {saving ? 'Creating…' : 'Create event'}
          </button>
        </>
      }
    >
      <form id="ticketbro-create-event" onSubmit={submit} className="space-y-4">
        <Field label="Event name">
          {(id) => (
            <input id={id} className={INPUT} value={title} onChange={(e) => updateTitle(e.target.value)} placeholder="Saturday Sunset Sessions" autoFocus />
          )}
        </Field>
        <Field label="Custom URL slug" hint={`Public page: /e/${slug || 'your-event'}`}>
          {(id) => (
            <input
              id={id}
              className={INPUT}
              value={slug}
              onChange={(e) => {
                setSlugTouched(true)
                setSlug(slugify(e.target.value))
              }}
            />
          )}
        </Field>
        {error && <ErrorNote>{error}</ErrorNote>}
      </form>
    </Modal>
  )
}

export default function TicketBroHome() {
  const { currentUser } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [events, setEvents] = useState(null)
  const [error, setError] = useState('')
  const creating = searchParams.get('new') === '1'

  const load = useCallback(async () => {
    if (!currentUser?.id) return
    try {
      setEvents(await fetchEvents(currentUser.id))
    } catch (err) {
      setError(err.message)
    }
  }, [currentUser?.id])

  useEffect(() => {
    load()
  }, [load])

  const openCreate = () => setSearchParams({ new: '1' })
  const closeCreate = () => setSearchParams({})

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageTitle
        eyebrow="TicketBro"
        title="Your events"
        description="Create events, sell tickets, and run your guest list from one place."
        actions={
          <button type="button" onClick={openCreate} className={BTN_PRIMARY}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Create event
          </button>
        }
      />

      {error && <ErrorNote>{error}</ErrorNote>}

      {events === null && !error && <p className="text-sm text-[#8A8F98]">Loading events…</p>}

      {events?.length === 0 && (
        <EmptyState
          title="No events yet"
          description="Create your first event to start building its page and ticket tiers."
          action={
            <button type="button" onClick={openCreate} className={BTN_PRIMARY}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Create event
            </button>
          }
        />
      )}

      {events?.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {events.map((event) => (
            <Link
              key={event.id}
              to={`/ticketbro/events/${event.id}/overview`}
              className={`${PANEL} group flex flex-col gap-4 overflow-hidden p-5 hover:border-white/[0.15]`}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                  <Ticket className="h-5 w-5" aria-hidden="true" />
                </span>
                <StatusPill tone={event.isPublished ? 'live' : 'muted'}>{event.isPublished ? 'Live' : 'Draft'}</StatusPill>
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-base font-semibold text-white">{event.title || 'Untitled event'}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-[#8A8F98]">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" /> {formatEventDate(event.startsAt)}
                </p>
                {event.venueName && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-[#8A8F98]">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> <span className="truncate">{event.venueName}</span>
                  </p>
                )}
              </div>
              <span className="mt-auto text-xs font-medium text-zinc-400 group-hover:text-white">Open event →</span>
            </Link>
          ))}
        </div>
      )}

      {creating && currentUser?.id && <CreateEventModal userId={currentUser.id} onClose={closeCreate} />}
    </div>
  )
}
