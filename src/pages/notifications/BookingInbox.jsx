import { useState } from 'react'
import { Archive, ArchiveRestore, Eye, EyeOff, Mail, Check } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import Segmented from '../../components/Segmented'
import { useBooking } from '../../context/BookingContext'
import { useNotifications } from '../../context/NotificationsContext'
import { useToast } from '../../context/ToastContext'
import { parseBudget } from '../../lib/bookings'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'
import { formatMoney, toZar } from '../../lib/format'
import { BOOKING_FILTERS, buildReplyMailto, formatEventDate, formatTimestamp } from '../../lib/notifications'

const FILTER_OPTIONS = BOOKING_FILTERS.map((value) => ({ value, label: value }))

function matchesFilter(booking, filter) {
  switch (filter) {
    case 'Unread':
      return !booking.read && !booking.archived
    case 'Accepted':
      return booking.status === 'accepted' && !booking.archived
    case 'Archived':
      return booking.archived
    default:
      return !booking.archived
  }
}

function BookingCard({ booking, onAccept, onToggleRead, onToggleArchive }) {
  const accepted = booking.status === 'accepted'
  const budget = formatMoney(toZar(booking.budget, booking.currency), booking.currency)

  return (
    <article className="glass flex flex-col gap-4 rounded-2xl p-5">
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          {!booking.read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-white" aria-label="Unread" />}
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-white">{booking.clientName}</h3>
            <p className="truncate text-sm text-zinc-300">{booking.eventName}</p>
            <p className="truncate text-xs text-zinc-500">
              {booking.venue} · {booking.city}
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-white/15 px-2.5 py-1 text-[11px] tracking-wide text-zinc-300 uppercase">
          {accepted ? 'Accepted' : 'New'}
        </span>
      </header>

      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs text-zinc-500">Event date</dt>
          <dd className="text-zinc-200">{formatEventDate(booking.eventDate)}</dd>
        </div>
        <div>
          <dt className="text-xs text-zinc-500">Budget</dt>
          <dd className="text-zinc-200">{budget}</dd>
        </div>
        <div>
          <dt className="text-xs text-zinc-500">Received</dt>
          <dd className="text-zinc-200">{formatTimestamp(booking.createdAt)}</dd>
        </div>
      </dl>

      {booking.message && <p className="text-sm leading-relaxed text-zinc-400">{booking.message}</p>}

      <div className="flex flex-wrap gap-2 border-t border-white/10 pt-4">
        <button type="button" onClick={onAccept} disabled={accepted} className={BUTTON_PRIMARY}>
          <Check className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          {accepted ? 'Added to My Gigs' : 'Accept & Add to My Gigs'}
        </button>
        <a href={buildReplyMailto(booking)} className={BUTTON_GHOST}>
          <Mail className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          Reply via Email
        </a>
        <button type="button" onClick={onToggleRead} className={BUTTON_GHOST}>
          {booking.read ? <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> : <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
          {booking.read ? 'Mark Unread' : 'Mark Read'}
        </button>
        <button type="button" onClick={onToggleArchive} className={BUTTON_GHOST}>
          {booking.archived ? <ArchiveRestore className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> : <Archive className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
          {booking.archived ? 'Unarchive' : 'Archive'}
        </button>
      </div>
    </article>
  )
}

export default function BookingInbox() {
  const [filter, setFilter] = useState('All')
  const { bookings, acceptBooking, setBookingRead, setBookingArchived, markAllBookingsRead } = useNotifications()
  const { addGig } = useBooking()
  const { notify } = useToast()

  const hasUnreadBookings = bookings.some((booking) => !booking.read)
  const visible = bookings
    .filter((booking) => matchesFilter(booking, filter))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  const handleAccept = async (booking) => {
    if (!booking.venue.trim()) {
      notify('Add a venue to this enquiry before accepting.', 'error')
      return
    }
    const { fee, currency } = parseBudget(booking.budget, booking.currency || 'ZAR')
    const result = await addGig({
      eventName: booking.eventName,
      venue: booking.venue,
      city: booking.city,
      date: booking.eventDate,
      time: booking.startTime || '20:00',
      promoterName: booking.clientName,
      promoterPhone: booking.phone,
      promoterEmail: booking.email,
      fee,
      currency,
      status: 'Pending',
      notes: booking.message,
    })
    if (!result.ok) {
      notify(`Gig not saved: ${result.error}`, 'error')
      return
    }
    acceptBooking(booking.id)
    notify(`${booking.eventName} added to My Gigs.`)
  }

  return (
    <>
      <PageHeader
        eyebrow="Notifications"
        title="Bookings"
        description="Enquiries from your public booking card. Accepting one adds it to My Gigs and the venue database."
      />

      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented label="Filter bookings" options={FILTER_OPTIONS} value={filter} onChange={setFilter} />
          <button type="button" onClick={markAllBookingsRead} disabled={!hasUnreadBookings} className={BUTTON_GHOST}>
            Mark all as read
          </button>
        </div>

        {visible.length === 0 ? (
          <div className="glass rounded-2xl p-8 text-center text-sm text-zinc-400">
            No {filter === 'All' ? '' : filter.toLowerCase() + ' '}bookings right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {visible.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                onAccept={() => handleAccept(booking)}
                onToggleRead={() => setBookingRead(booking.id, !booking.read)}
                onToggleArchive={() => setBookingArchived(booking.id, !booking.archived)}
              />
            ))}
          </div>
        )}
      </div>
    </>
  )
}
