import { CalendarDays, ClipboardList, MapPin, Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { formatGigDate, formatGigFee, formatGigTimeRange, hasGigPassed, isCancelledGig } from '../lib/bookings'
import { BUTTON_GHOST } from '../lib/classes'
import GigInvoiceAction from './GigInvoiceAction'

const STATUS_TONES = {
  Confirmed: 'border-emerald-300/30 bg-emerald-300/10 text-emerald-200',
  Pending: 'border-amber-200/30 bg-amber-200/10 text-amber-100',
  'Deposit Paid': 'border-accent/30 bg-accent/10 text-accent',
  Completed: 'border-zinc-400/30 bg-zinc-400/10 text-zinc-300',
  Cancelled: 'border-rose-300/30 bg-rose-300/10 text-rose-200',
}

const ACTION_BUTTON = `${BUTTON_GHOST} w-full justify-center whitespace-nowrap`

export default function GigCard({ gig, rider = null, canCreateRider = false, onOpen, onViewRider, className = '' }) {
  const navigate = useNavigate()
  const cancelled = isCancelledGig(gig)
  const passed = hasGigPassed(gig)
  const strike = passed || cancelled ? 'line-through' : ''
  const muted = cancelled ? 'opacity-60 grayscale' : passed ? 'opacity-70' : ''
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(gig.id)}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onOpen(gig.id)
        }
      }}
      className={`glass group flex w-full cursor-pointer flex-col gap-3 rounded-2xl p-4 text-left transition hover:bg-white/15 ${muted} ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className={`flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-accent uppercase ${strike}`}>
          <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          {formatGigDate(gig.date)}
        </span>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${STATUS_TONES[gig.status] ?? ''}`}>
          {gig.status}
        </span>
      </div>
      <div className="flex min-w-0 items-center gap-3">
        {gig.flyerUrl && (
          <img
            src={gig.flyerUrl}
            alt=""
            loading="lazy"
            className="h-14 w-14 shrink-0 rounded-xl border border-white/15 object-cover"
          />
        )}
        <div className="min-w-0">
          <p className={`truncate font-display text-sm font-semibold text-white ${strike}`}>{gig.eventName}</p>
          <p className={`mt-1 flex items-center gap-1.5 truncate text-xs text-zinc-300 ${strike}`}>
            <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            {gig.venue}, {gig.city}
          </p>
        </div>
      </div>
      <div className="mt-auto flex items-center justify-between text-xs text-zinc-300">
        <span>{formatGigTimeRange(gig) || 'Time TBC'}</span>
        <span className="font-display font-semibold text-white">{formatGigFee(gig)}</span>
      </div>
      {cancelled && gig.cancellationReason && (
        <p className="line-clamp-2 text-xs text-rose-200/80">Reason: {gig.cancellationReason}</p>
      )}
      <div className="flex flex-col gap-2">
        {!cancelled && <GigInvoiceAction gig={gig} className="w-full justify-center whitespace-nowrap" />}
        {rider ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onViewRider(rider.id)
            }}
            className={ACTION_BUTTON}
          >
            <ClipboardList className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            View Rider
          </button>
        ) : (
          !cancelled &&
          canCreateRider && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                navigate(`/rider/build?gigId=${gig.id}`)
              }}
              className={ACTION_BUTTON}
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Create Rider?
            </button>
          )
        )}
      </div>
    </div>
  )
}
