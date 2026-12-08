import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Sparkles, TriangleAlert, X } from 'lucide-react'
import VerifiedBadge from './VerifiedBadge'
import { HERO_PROMO_DISMISS_KEY, isHeroPromoLive } from '../lib/appConfig'
import { formatTimestamp } from '../lib/notifications'
import { useNotifications } from '../context/NotificationsContext'

const INBOX_PREVIEW_COUNT = 3

function readDismissedId() {
  try {
    return window.localStorage.getItem(HERO_PROMO_DISMISS_KEY)
  } catch {
    return null
  }
}

function SpotlightIcon({ icon }) {
  if (icon === 'verified') return <VerifiedBadge className="h-7 w-7" label="Verification" />
  if (icon === 'caution') return <TriangleAlert className="h-7 w-7 text-amber-400" strokeWidth={1.75} aria-hidden="true" />
  if (icon === 'sparkles') return <Sparkles className="h-7 w-7 text-zinc-200" strokeWidth={1.75} aria-hidden="true" />
  return null
}

function SpotlightPanel({ promo, onDismiss }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <span className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold tracking-wider text-zinc-200 uppercase">
          {promo.badgeText}
        </span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss spotlight"
          className="-m-1 rounded-lg p-1 text-zinc-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      <div className="flex items-center gap-2">
        {promo.icon !== 'none' && <SpotlightIcon icon={promo.icon} />}
        <p className="font-display text-sm font-bold text-white">{promo.title}</p>
      </div>
      {promo.description && <p className="text-xs leading-relaxed text-zinc-400">{promo.description}</p>}
      {promo.ctaRoute && (
        <Link to={promo.ctaRoute} className="group mt-1 inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-zinc-200 hover:text-white hover:underline">
          {promo.ctaLabel}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      )}
    </div>
  )
}

function InboxPanel({ items, unreadCount }) {
  return (
    <div className="flex flex-col gap-2">
      {items.length === 0 ? (
        <p className="py-3 text-center text-xs text-zinc-500">No new enquiries or updates</p>
      ) : (
        <ul className="flex flex-col divide-y divide-white/10">
          {items.map((item) => (
            <li key={item.key}>
              <Link to={item.to} className="flex min-w-0 flex-col gap-0.5 py-2 transition-colors hover:bg-white/5">
                <div className="flex items-center gap-2">
                  {!item.read && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-white/80" aria-label="Unread" />}
                  <p className="min-w-0 flex-1 truncate text-xs font-semibold text-white">{item.title}</p>
                  <time className="shrink-0 text-[10px] text-zinc-500" dateTime={item.createdAt}>
                    {formatTimestamp(item.createdAt)}
                  </time>
                </div>
                <p className="truncate pl-3.5 text-[11px] text-zinc-400">{item.preview}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link
        to="/notifications/bookings"
        className="group inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-zinc-200 hover:text-white hover:underline"
      >
        Open Inbox
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        {unreadCount > 0 && <span className="sr-only">({unreadCount} unread)</span>}
      </Link>
    </div>
  )
}

// Two-tab hub: admin spotlight and the latest notifications. Inbox is the default when no spotlight is live.
export default function HeroHubCard({ promo, className = '' }) {
  const { bookings, updates, unreadCount } = useNotifications()
  const [dismissedId, setDismissedId] = useState(readDismissedId)
  const [tab, setTab] = useState(null)

  const spotlightLive = isHeroPromoLive(promo) && dismissedId !== promo.id
  const showSpotlight = spotlightLive && tab !== 'inbox'

  const items = useMemo(
    () =>
      [
        ...bookings
          .filter((booking) => !booking.archived)
          .map((booking) => ({
            key: `booking-${booking.id}`,
            title: booking.clientName || 'New booking enquiry',
            preview: booking.eventName || booking.venue || 'Booking enquiry',
            createdAt: booking.createdAt,
            read: booking.read,
            to: '/notifications/bookings',
          })),
        ...updates.map((update) => ({
          key: `update-${update.id}`,
          title: update.title,
          preview: update.body,
          createdAt: update.createdAt,
          read: update.read,
          to: '/notifications/updates',
        })),
      ]
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, INBOX_PREVIEW_COUNT),
    [bookings, updates],
  )

  const dismiss = () => {
    try {
      window.localStorage.setItem(HERO_PROMO_DISMISS_KEY, promo.id)
    } catch {
      // Storage blocked: the spotlight stays hidden for this session only.
    }
    setDismissedId(promo.id)
  }

  const tabClass = (active) =>
    `flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
      active ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-white'
    }`

  return (
    <section
      aria-label="Home hub"
      className={`relative overflow-hidden rounded-2xl border border-white/15 bg-[#111113]/75 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(circle at top right, rgba(255,255,255,0.05) 0%, transparent 60%)' }}
      />
      <div className="relative flex flex-col gap-3">
        <div role="tablist" aria-label="Home hub tabs" className="flex gap-1 rounded-xl border border-white/10 bg-black/20 p-1">
          <button
            type="button"
            role="tab"
            aria-selected={showSpotlight}
            disabled={!spotlightLive}
            onClick={() => setTab('spotlight')}
            className={`${tabClass(showSpotlight)} disabled:cursor-not-allowed disabled:opacity-40`}
          >
            Spotlight
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!showSpotlight}
            onClick={() => setTab('inbox')}
            className={tabClass(!showSpotlight)}
          >
            Inbox
            {unreadCount > 0 && (
              <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-white/15 px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
        </div>

        {showSpotlight ? (
          <SpotlightPanel promo={promo} onDismiss={dismiss} />
        ) : (
          <InboxPanel items={items} unreadCount={unreadCount} />
        )}
      </div>
    </section>
  )
}
