import { useState } from 'react'
import { CalendarDays, MapPin } from 'lucide-react'
import GigDetailModal from './GigDetailModal'
import Modal from './Modal'
import { useBooking } from '../context/BookingContext'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../lib/classes'
import { formatGigDate, formatGigTimeRange } from '../lib/bookings'
import { startOfToday, toIsoDate } from '../lib/format'
import {
  REMINDER_LABELS,
  daysUntilGig,
  dismissReminder,
  getReminderCandidates,
  loadDismissedReminders,
  reminderKey,
} from '../lib/gigReminders'

// Shows one popup per upcoming gig (1-2 days out or day of). Dismissal is stored per gig per day,
// so each gig reappears on the next day and never repeats on refresh within the same day.
export default function GigReminderPopup() {
  const { gigs } = useBooking()
  const [dismissed, setDismissed] = useState(loadDismissedReminders)
  const [detailGigId, setDetailGigId] = useState(null)

  const today = startOfToday()
  const todayIso = toIsoDate(today)
  const pending = getReminderCandidates(gigs, today).filter(
    ({ gig }) => !dismissed[reminderKey(gig.id, todayIso)],
  )
  const current = pending[0] ?? null
  const detailGig = gigs.find((gig) => gig.id === detailGigId) ?? null

  const dismiss = (gigId) => setDismissed((previous) => dismissReminder(previous, gigId, todayIso))

  const openDetails = (gigId) => {
    dismiss(gigId)
    setDetailGigId(gigId)
  }

  return (
    <>
      {current && (
        <Modal title="Upcoming gig" onClose={() => dismiss(current.gig.id)}>
          <div className="flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <span className="rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-[11px] font-semibold tracking-[0.14em] text-accent uppercase">
                {REMINDER_LABELS[current.days] ?? `In ${daysUntilGig(current.gig, today)} days`}
              </span>
              <span className="text-xs text-zinc-400">{current.gig.status}</span>
            </div>

            <div className="flex items-center gap-4">
              {current.gig.flyerUrl && (
                <img
                  src={current.gig.flyerUrl}
                  alt=""
                  className="h-20 w-20 shrink-0 rounded-xl border border-white/15 object-cover"
                />
              )}
              <div className="min-w-0">
                <p className="font-display text-base font-semibold text-white">{current.gig.eventName}</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-zinc-300">
                  <CalendarDays className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  {formatGigDate(current.gig.date, { weekday: 'long', day: 'numeric', month: 'long' })}
                  {formatGigTimeRange(current.gig) ? ` · ${formatGigTimeRange(current.gig)}` : ''}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-zinc-300">
                  <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  {current.gig.venue}
                  {current.gig.city ? `, ${current.gig.city}` : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => dismiss(current.gig.id)} className={BUTTON_GHOST}>
                Got it
              </button>
              <button type="button" onClick={() => openDetails(current.gig.id)} className={BUTTON_PRIMARY}>
                View Gig Details
              </button>
            </div>
          </div>
        </Modal>
      )}

      {detailGig && <GigDetailModal key={detailGig.id} gig={detailGig} onClose={() => setDetailGigId(null)} />}
    </>
  )
}
