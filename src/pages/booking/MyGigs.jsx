import { useEffect, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import ByomTipPill from '../../components/ByomTipPill'
import EmptyStateCard from '../../components/EmptyStateCard'
import GigCard from '../../components/GigCard'
import GigDetailModal from '../../components/GigDetailModal'
import RiderSnapshotModal from '../../components/rider/RiderSnapshotModal'
import PageHeader from '../../components/PageHeader'
import { getGuideHref } from '../../data/helpGuidesData'
import SameDayItineraryCard from '../../components/SameDayItineraryCard'
import { useAuth } from '../../context/AuthContext'
import { useBooking } from '../../context/BookingContext'
import { useToast } from '../../context/ToastContext'
import {
  COMPLETED_STATUS,
  GIG_FILTERS,
  buildSameDayItineraries,
  hasGigPassed,
  isCancelledGig,
  isPastGig,
  matchesGigFilter,
  sortGigs,
} from '../../lib/bookings'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'
import { startOfToday } from '../../lib/format'
import { fetchLinkedRidersByGig } from '../../lib/riders'

const SCROLL_STEP = 300

export default function MyGigs() {
  const navigate = useNavigate()
  const { gigs } = useBooking()
  const { currentUser } = useAuth()
  const { notify } = useToast()
  const userId = currentUser?.id
  const [filter, setFilter] = useState('All')
  const [selectedId, setSelectedId] = useState(null)
  const [viewRiderId, setViewRiderId] = useState(null)
  const [ridersByGig, setRidersByGig] = useState(() => new Map())
  const carouselRef = useRef(null)

  useEffect(() => {
    if (!userId) return
    let active = true
    fetchLinkedRidersByGig(userId)
      .then((map) => {
        if (active) setRidersByGig(map)
      })
      .catch((error) => notify(error.message || 'Could not load linked riders', 'error'))
    return () => {
      active = false
    }
  }, [userId, notify])

  const today = startOfToday()
  const sorted = sortGigs(gigs)
  const upcoming = sorted.filter((gig) => !isPastGig(gig, today))
  const itineraries = buildSameDayItineraries(gigs, today)
  const filtered = sorted.filter((gig) => matchesGigFilter(gig, filter, today))
  const selectedGig = gigs.find((gig) => gig.id === selectedId)
  // Riders can only be created for gigs that have not yet taken place.
  const canCreateRider = (gig) =>
    !isPastGig(gig, today) && !hasGigPassed(gig) && gig.status !== COMPLETED_STATUS && !isCancelledGig(gig)

  const scrollCarousel = (direction) => {
    carouselRef.current?.scrollBy({ left: direction * SCROLL_STEP, behavior: 'smooth' })
  }

  return (
    <>
      <ByomTipPill
        guideId="gig-calendar"
        tip="Log every hold as a pencil booking first. It keeps your calendar honest before anything is signed."
        onOpenHelp={(id) => navigate(getGuideHref(id))}
      />
      <PageHeader
        eyebrow="Booking Planner"
        title="My Gigs"
        description="Upcoming bookings first, then the full history. Select a gig to view, edit or update its status."
        actions={
          <Link to="/booking/add-gig" className={BUTTON_PRIMARY}>
            <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Add New Gig
          </Link>
        }
      />

      <section aria-labelledby="upcoming-heading" className="mb-8">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 id="upcoming-heading" className="font-display text-sm font-semibold tracking-wide text-white uppercase">
            Upcoming
          </h3>
          {upcoming.length > 1 && (
            <div className="flex gap-2">
              <button type="button" onClick={() => scrollCarousel(-1)} aria-label="Previous gigs" className={`${BUTTON_GHOST} h-9 w-9 px-0`}>
                <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button type="button" onClick={() => scrollCarousel(1)} aria-label="Next gigs" className={`${BUTTON_GHOST} h-9 w-9 px-0`}>
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {itineraries.length > 0 && (
          <div className="mb-4 space-y-4">
            {itineraries.map((itinerary) => (
              <SameDayItineraryCard key={itinerary.date} itinerary={itinerary} />
            ))}
          </div>
        )}

        {upcoming.length === 0 ? (
          <EmptyStateCard
            icon={CalendarDays}
            title="No gigs scheduled yet"
            description="Add your first booking and it will show up here, ready to track."
            actionLabel="Add your first booking"
            actionTo="/booking/add-gig"
          />
        ) : (
          <div
            ref={carouselRef}
            className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {upcoming.map((gig) => (
              <GigCard
                key={gig.id}
                gig={gig}
                rider={ridersByGig.get(gig.id)}
                canCreateRider={canCreateRider(gig)}
                onOpen={setSelectedId}
                onViewRider={setViewRiderId}
                className="w-72 shrink-0 snap-start"
              />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="all-gigs-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 id="all-gigs-heading" className="font-display text-sm font-semibold tracking-wide text-white uppercase">
            All gigs <span className="text-zinc-400">({filtered.length})</span>
          </h3>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter gigs">
            {GIG_FILTERS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={filter === option}
                onClick={() => setFilter(option)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  filter === option
                    ? 'border-white bg-white text-zinc-950'
                    : 'border-white/20 bg-white/10 text-zinc-200 hover:bg-white/20'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="rounded-2xl border border-white/15 bg-white/5 p-6 text-sm text-zinc-300">No gigs match this filter.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((gig) => (
              <GigCard
                key={gig.id}
                gig={gig}
                rider={ridersByGig.get(gig.id)}
                canCreateRider={canCreateRider(gig)}
                onOpen={setSelectedId}
                onViewRider={setViewRiderId}
              />
            ))}
          </div>
        )}
      </section>

      {selectedGig && (
        <GigDetailModal key={selectedGig.id} gig={selectedGig} onClose={() => setSelectedId(null)} />
      )}
      {viewRiderId && <RiderSnapshotModal key={viewRiderId} riderId={viewRiderId} onClose={() => setViewRiderId(null)} />}
    </>
  )
}
