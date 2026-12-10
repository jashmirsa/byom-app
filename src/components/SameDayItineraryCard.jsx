import { useState } from 'react'
import { AlertTriangle, ChevronDown, MapPin } from 'lucide-react'
import { formatGigDate } from '../lib/bookings'

const GLASS_CARD =
  'bg-white/[0.04] backdrop-blur-xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]'
const GLASS_ROW =
  'bg-white/[0.04] backdrop-blur-xl border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'

const STATUS_TONES = {
  Confirmed: 'border-emerald-300/30 bg-emerald-300/10 text-emerald-200',
  Pending: 'border-amber-200/30 bg-amber-200/10 text-amber-100',
  'Deposit Paid': 'border-accent/30 bg-accent/10 text-accent',
  Completed: 'border-zinc-400/30 bg-zinc-400/10 text-zinc-300',
}

const GAP_TONES = {
  gap: 'border-white/10 bg-white/5 text-zinc-300',
  tight: 'border-amber-200/30 bg-amber-200/10 text-amber-100',
  overlap: 'border-rose-300/30 bg-rose-300/10 text-rose-200',
}

export default function SameDayItineraryCard({ itinerary }) {
  const { date, isToday, stops, window: setWindow } = itinerary
  const dateLabel = formatGigDate(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  // Today's run of show opens by default; other dates start collapsed so the workspace stays uncluttered.
  const [expanded, setExpanded] = useState(isToday)
  const timelineId = `itinerary-${date}`

  return (
    <section
      aria-label={isToday ? "Today's run of show" : `Multi-gig itinerary for ${dateLabel}`}
      className={`rounded-2xl p-4 sm:p-5 ${GLASS_CARD}`}
    >
      <header className={`flex flex-wrap items-center justify-between gap-2 ${expanded ? 'border-b border-white/10 pb-3' : ''}`}>
        <div className="min-w-0">
          <p className="text-[10px] font-medium tracking-widest text-accent uppercase">
            {isToday ? "Today's Run of Show" : 'Multi-gig itinerary'}
          </p>
          <h4 className="mt-1 font-display text-sm font-semibold tracking-wide text-white uppercase">
            {isToday ? dateLabel : `${dateLabel} — Multi-gig itinerary`}
          </h4>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] text-zinc-300">
            {stops.length} sets
          </span>
          {!expanded && setWindow && (
            <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 font-display text-[10px] whitespace-nowrap text-white tabular-nums">
              {setWindow.label}
            </span>
          )}
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            aria-controls={timelineId}
            aria-label={expanded ? 'Collapse itinerary' : 'Expand itinerary'}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/5 text-zinc-300 transition hover:border-white/30 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:outline-none"
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-300 motion-reduce:transition-none ${expanded ? 'rotate-180' : ''}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>
        </div>
      </header>

      <div
        id={timelineId}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
          expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
        aria-hidden={!expanded}
      >
      <div className="min-h-0 overflow-hidden">
      <ol className="relative mt-4 space-y-4">
        <span aria-hidden="true" className="absolute top-2 bottom-2 left-[5px] w-px bg-white/15" />
        {stops.map((stop) => (
          <li key={stop.id} className="relative pl-7">
            <span aria-hidden="true" className="absolute top-2 left-0 h-3 w-3 rounded-full border-2 border-accent bg-[#09090b]" />
            <div className={`rounded-xl p-3 ${GLASS_ROW}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-display text-sm font-semibold whitespace-nowrap text-white tabular-nums">
                  {stop.rangeLabel || 'Time TBC'}
                </p>
                {stop.status && (
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${STATUS_TONES[stop.status] ?? 'border-white/10 bg-white/5 text-zinc-300'}`}>
                    {stop.status}
                  </span>
                )}
              </div>
              <p className="mt-1.5 truncate text-sm font-medium text-white">{stop.title}</p>
              {stop.venue && (
                <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-zinc-400">
                  <MapPin className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="truncate">{stop.venue}</span>
                </p>
              )}
            </div>

            {stop.gapToNext && (
              <div className={`mt-2 flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] ${GAP_TONES[stop.gapToNext.tone]}`}>
                {stop.gapToNext.tone === 'overlap' && <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
                <span>{stop.gapToNext.label}</span>
              </div>
            )}
          </li>
        ))}
      </ol>
      </div>
      </div>
    </section>
  )
}
