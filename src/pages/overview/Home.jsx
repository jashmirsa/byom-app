import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays } from 'lucide-react'
import GigDetailModal from '../../components/GigDetailModal'
import EmptyStateCard from '../../components/EmptyStateCard'
import GlassCard from '../../components/GlassCard'
import PageHeader from '../../components/PageHeader'
import RevenueSnapshot from '../../components/RevenueSnapshot'
import HolographicMemberCard from '../../components/HolographicMemberCard'
import SameDayItineraryCard from '../../components/SameDayItineraryCard'
import SetupProgressBanner from '../../components/SetupProgressBanner'
import { useAccount } from '../../context/AccountContext'
import { useAdmin } from '../../context/AdminContext'
import { useBooking } from '../../context/BookingContext'
import { useInvoices } from '../../context/InvoiceContext'
import { useMedia } from '../../context/MediaContext'
import { useNetworking } from '../../context/NetworkingContext'
import { buildSameDayItineraries, isCancelledGig, isPastGig, sortGigs } from '../../lib/bookings'
import {
  buildInfluencerItems,
  countActiveCampaigns,
  countBrandPartners,
  countGigsThisMonth,
  countOpenDeliverables,
  countVenuesOnFile,
  formatNextGigIn,
  sumUnpaidZar,
} from '../../lib/dashboard'
import { addDays, formatMoney, isSameDay, parseIsoDate, startOfToday, toIsoDate, toZar } from '../../lib/format'
import { excludeCancelledGigInvoices } from '../../lib/revenue'

// Makes a non-button element keyboard-operable like a button.
function clickableProps(onActivate) {
  return {
    role: 'button',
    tabIndex: 0,
    onClick: onActivate,
    onKeyDown: (event) => {
      if (event.target !== event.currentTarget) return
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        onActivate()
      }
    },
  }
}

export default function Home() {
  const navigate = useNavigate()
  const { isDJ, isVerified, brandKit } = useAccount()
  const { pressKit } = useMedia()
  const { _settings } = useAdmin()
  const { gigs, contacts } = useBooking()
  const { invoices } = useInvoices()
  const { scoutedVenues, brandCrm, socialCampaigns } = useNetworking()
  const [currency, setCurrency] = useState('ZAR')
  const [now] = useState(() => new Date())
  const [selectedGigId, setSelectedGigId] = useState(null)

  const today = startOfToday()
  const todayIso = toIsoDate(today)
  const sortedGigs = sortGigs(gigs)
  const upcomingGigs = sortedGigs.filter((gig) => !isPastGig(gig, today) && !isCancelledGig(gig))
  const liveInvoices = excludeCancelledGigInvoices(invoices, gigs)
  const nextGig = upcomingGigs[0] ?? null
  const itineraries = buildSameDayItineraries(upcomingGigs, today)
  const selectedGig = gigs.find((gig) => gig.id === selectedGigId) ?? null
  const gigItems = upcomingGigs.map((gig) => ({
    id: gig.id,
    date: parseIsoDate(gig.date),
    title: gig.eventName,
    subtitle: `${gig.venue} · ${gig.city}`,
    feeZar: toZar(gig.fee, gig.currency),
    status: gig.status,
    flyerUrl: gig.flyerUrl,
  }))
  const influencerItems = buildInfluencerItems(brandCrm, socialCampaigns, today)
  const items = isDJ ? gigItems : influencerItems
  const week = Array.from({ length: 7 }, (_, index) => addDays(today, index))

  const stats = isDJ
    ? [
        { label: 'Gigs this month', value: String(countGigsThisMonth(gigs, now)), onClick: () => navigate('/booking/my-gigs') },
        {
          label: 'Deposits pending',
          value: formatMoney(sumUnpaidZar(liveInvoices, todayIso), currency),
          onClick: () => navigate('/invoices/all?filter=Unpaid'),
        },
        {
          label: 'Next gig in',
          value: formatNextGigIn(gigs, today),
          onClick: nextGig ? () => setSelectedGigId(nextGig.id) : undefined,
        },
        { label: 'Venues on file', value: String(countVenuesOnFile(contacts, scoutedVenues)) },
      ]
    : [
        { label: 'Active campaigns', value: String(countActiveCampaigns(brandCrm)) },
        { label: 'Deliverables due', value: String(countOpenDeliverables(socialCampaigns)) },
        { label: 'Brand partners', value: String(countBrandPartners(brandCrm)) },
        { label: 'Payments pending', value: formatMoney(sumUnpaidZar(liveInvoices, todayIso), currency) },
      ]

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title="Home"
        description={
          isDJ
            ? 'Your gigs, earnings and week at a glance.'
            : 'Your brand campaigns, earnings and week at a glance.'
        }
      />

      <SetupProgressBanner brandKit={brandKit} pressKit={pressKit} dismissible />

      <div className="mb-6 animate-fade-up animation-delay-0">
        <HolographicMemberCard 
          user={brandKit} 
          isDJ={isDJ} 
          isVerified={isVerified} 
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <GlassCard className="h-fit min-w-0 self-start animate-fade-up animation-delay-100 xl:col-span-7">

          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-white">
              {isDJ ? 'Upcoming Gigs' : 'Upcoming Campaigns & Gigs'}
            </h3>
            <span className="text-xs text-zinc-500">{items.length} scheduled</span>
          </div>
          {isDJ && itineraries.length > 0 && (
            <div className="mt-4 space-y-4">
              {itineraries.map((itinerary) => (
                <SameDayItineraryCard key={itinerary.date} itinerary={itinerary} />
              ))}
            </div>
          )}
          {items.length === 0 ? (
            <div className="mt-4">
              <EmptyStateCard
                icon={CalendarDays}
                title={isDJ ? 'No gigs scheduled yet' : 'No campaigns or gigs yet'}
                description={isDJ ? 'Add your first booking and it will appear here.' : 'Campaigns you add will show up here.'}
                actionLabel={isDJ ? 'Add your first booking' : undefined}
                actionTo={isDJ ? '/booking/add-gig' : undefined}
              />
            </div>
          ) : (
          <ul className="mt-4 space-y-3">
            {items.map((item, index) => (
              <li
                key={item.id}
                className="animate-gig-row"
                style={{ animationDelay: `${50 * index}ms` }}
              >
                <div
                  {...(isDJ ? clickableProps(() => setSelectedGigId(item.id)) : {})}
                  className={`flex items-center gap-3 rounded-2xl border border-white/5 bg-white/[0.03] p-3 transition-all duration-200 hover:border-accent/30 hover:bg-white/[0.05] sm:gap-4 ${isDJ ? 'cursor-pointer' : ''}`}
                >
                  {item.flyerUrl && (
                    <img
                      src={item.flyerUrl}
                      alt=""
                      loading="lazy"
                      className="h-12 w-12 shrink-0 rounded-xl border border-white/10 object-cover sm:h-14 sm:w-14"
                    />
                  )}
                  <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-white/10 bg-white/5 sm:h-14 sm:w-14">
                    <span className="font-display text-lg leading-none font-semibold text-white">
                      {item.date.getDate()}
                    </span>
                    <span className="mt-1 text-[10px] tracking-wider text-accent/70 uppercase font-medium">
                      {item.date.toLocaleString('en-US', { month: 'short' })}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white">{item.title}</p>
                    <p className="truncate text-xs text-zinc-400">{item.subtitle}</p>
                  </div>
                  <div className="shrink-0 text-right whitespace-nowrap">
                    {item.feeZar != null && (
                      <p className="font-display text-xs font-semibold text-white sm:text-sm">
                        {formatMoney(item.feeZar, currency)}
                      </p>
                    )}
                    <span className={`mt-1 inline-block rounded-full border border-white/10 bg-white/5 py-0.5 text-[10px] text-zinc-300 relative ${item.status === 'Confirmed' || item.status === 'Pending' ? 'pr-4 pl-2' : 'px-2'}`}>
                      <span className="relative z-10">{item.status}</span>
                      {(item.status === 'Confirmed' || item.status === 'Pending') && (
                        <span className={`absolute right-1.5 top-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full ${item.status === 'Confirmed' ? 'bg-emerald-400 animate-status-pulse' : 'bg-amber-400 animate-status-pulse'}`} />
                      )}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          )}
        </GlassCard>

        <div className="min-w-0 animate-fade-up animation-delay-150 xl:col-span-5">
          <RevenueSnapshot now={now} currency={currency} onCurrencyChange={setCurrency} />
        </div>

        <div className="grid grid-cols-2 gap-4 xl:col-span-12 md:grid-cols-4">

          {stats.map((stat, index) => (
            <GlassCard 
              key={stat.label} 
              className={`p-4 md:p-5 animate-fade-up ${stat.onClick ? 'cursor-pointer transition hover:border-accent/30 hover:bg-white/10' : ''}`}
              style={{ animationDelay: `${200 + index * 50}ms` }}
              {...(stat.onClick ? clickableProps(stat.onClick) : {})}
            >
              <p className="text-xs text-zinc-400">{stat.label}</p>
              <p className="mt-2 font-display text-lg font-semibold text-white">{stat.value}</p>
            </GlassCard>
          ))}
        </div>

        <GlassCard className="min-w-0 xl:col-span-12 animate-fade-up animation-delay-400">
          <h3 className="text-sm font-medium text-white">Next 7 Days</h3>
          <div className="-mx-2 mt-4 overflow-x-auto px-2 pb-1">
            <div className="grid min-w-[560px] grid-cols-7 gap-2">
              {week.map((day) => {
                const dayItems = items.filter((item) => isSameDay(item.date, day))
                const isToday = isSameDay(day, today)
                return (
                  <div
                    key={day.toISOString()}
                    className={`flex min-h-28 flex-col rounded-2xl border p-2.5 md:p-3 transition-all duration-200 ${
                      isToday ? 'border-white/25 bg-white/10' : 'border-white/5 bg-white/[0.03]'
                    }`}
                  >
                    <p className="text-[10px] tracking-wider text-zinc-500 uppercase">
                      {day.toLocaleString('en-US', { weekday: 'short' })}
                    </p>
                    <p className="font-display text-base font-semibold text-white">{day.getDate()}</p>
                    <div className="mt-auto space-y-1 pt-2">
                      {dayItems.map((item) => (
                        <p
                          key={item.id}
                          title={item.title}
                          className="truncate rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] text-zinc-200"
                        >
                          {item.title}
                        </p>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </GlassCard>
      </div>

      {selectedGig && <GigDetailModal key={selectedGig.id} gig={selectedGig} onClose={() => setSelectedGigId(null)} />}
    </>
  )
}
