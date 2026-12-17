import { useEffect, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { ClipboardList, Heart, LayoutDashboard, Mic, Plus, ScanLine, Settings, Share2, Tag, Ticket, Wallet, ArrowLeft } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { fetchEvents } from '../../lib/ticketbro/data'

// Order and slugs match the sub-sidebar spec. `ready: false` tabs are Phase 3 placeholders.
export const TICKETBRO_TABS = [
  { slug: 'overview', label: 'Overview', icon: LayoutDashboard, ready: true },
  { slug: 'tickets', label: 'Tickets & Sales', icon: Ticket, ready: true },
  { slug: 'lineup', label: 'Lineup & Crew', icon: Mic, ready: true },
  { slug: 'affiliates', label: 'Affiliate & Promoters', icon: Share2, ready: true },
  { slug: 'promo-codes', label: 'Promo Codes', icon: Tag, ready: false },
  { slug: 'checkout-questions', label: 'Checkout Questions', icon: ClipboardList, ready: false },
  { slug: 'admissions', label: 'Admissions / Scanners', icon: ScanLine, ready: false },
  { slug: 'donations', label: 'Donations & Comms', icon: Heart, ready: false },
  { slug: 'payouts', label: 'Payouts & Banking', icon: Wallet, ready: false },
  { slug: 'advanced', label: 'Advanced', icon: Settings, ready: false },
]

export default function TicketBroSidebar({ activeEventId, activeTab }) {
  const { currentUser } = useAuth()
  const navigate = useNavigate()
  const [events, setEvents] = useState([])

  useEffect(() => {
    if (!currentUser?.id) return
    fetchEvents(currentUser.id).then(setEvents).catch(() => setEvents([]))
  }, [currentUser?.id])

  return (
    <aside className="flex flex-col gap-5 rounded-2xl border border-white/[0.08] bg-[#0A0A0D]/80 p-4 backdrop-blur-xl lg:sticky lg:top-4 lg:self-start">
      <div>
        <p className="text-[10px] font-semibold tracking-[0.2em] text-[#8A8F98] uppercase">BYOM • Plugins</p>
        <img src="/ticketbro-logo.png" alt="TicketBro" className="mt-2 h-9 w-auto" />
      </div>

      <div className="space-y-2">
        <label htmlFor="ticketbro-event-switcher" className="text-xs font-medium text-[#8A8F98]">
          Event
        </label>
        <select
          id="ticketbro-event-switcher"
          value={activeEventId ?? ''}
          onChange={(event) => navigate(`/ticketbro/events/${event.target.value}/${activeTab}`)}
          className="w-full rounded-xl border border-white/[0.08] bg-black/40 px-3 py-2.5 text-sm text-white outline-none focus:border-violet-400/60"
        >
          {!activeEventId && <option value="">Select an event</option>}
          {events.map((event) => (
            <option key={event.id} value={event.id}>
              {event.title || 'Untitled event'}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <Link to="/ticketbro" className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] px-2.5 py-2 text-xs font-medium text-zinc-300 hover:border-white/[0.15] hover:text-white">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> All Events
          </Link>
          <Link to="/ticketbro?new=1" className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/[0.08] px-2.5 py-2 text-xs font-medium text-zinc-300 hover:border-white/[0.15] hover:text-white">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Create Event
          </Link>
        </div>
      </div>

      {activeEventId && (
        <nav aria-label="TicketBro sections" className="flex flex-col gap-1">
          {TICKETBRO_TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <NavLink
                key={tab.slug}
                to={`/ticketbro/events/${activeEventId}/${tab.slug}`}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${
                    isActive
                      ? 'bg-violet-500/15 text-white shadow-[0_0_24px_-6px_rgba(139,92,246,0.6)] ring-1 ring-violet-400/30'
                      : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="flex-1 whitespace-nowrap">{tab.label}</span>
                {!tab.ready && <span className="rounded-full bg-white/[0.05] px-1.5 py-px text-[10px] text-zinc-500">Soon</span>}
              </NavLink>
            )
          })}
        </nav>
      )}

      <div className="mt-auto flex items-center gap-2 border-t border-white/[0.06] pt-4 text-xs text-[#8A8F98]">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
        BYOM Plugin • Connected
      </div>
    </aside>
  )
}
