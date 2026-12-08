import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAdminProfile } from '../context/AdminProfileContext'
import { SECTIONS } from '../data/navigation'
import AdminDevNotes from './AdminDevNotes'
import VerifiedBadge from './VerifiedBadge'

const HUB_TABS = [
  { id: 'shortcuts', label: 'Shortcuts' },
  { id: 'dev-notes', label: 'Dev Notes' },
]

// Admin shortcuts shown on the welcome card, in display order.
const SHORTCUTS = [
  { id: 'admin-profile', label: 'Admin Profile' },
  { id: 'admin-studio', label: 'App Studio' },
  { id: 'admin-menu', label: 'Menu Manager' },
  { id: 'admin-users', label: 'Manage Users' },
  { id: 'admin-create', label: 'Create User' },
  { id: 'admin-broadcast', label: 'Broadcast & Promo' },
  { id: 'admin-brands', label: 'Verified Brands' },
]

export default function AdminWelcomeCard() {
  const { profile } = useAdminProfile()
  const [tab, setTab] = useState('shortcuts')

  const adminPages = SECTIONS.find((section) => section.adminOnly)?.pages ?? []
  const shortcuts = SHORTCUTS.map((item) => {
    const page = adminPages.find((candidate) => candidate.id === item.id)
    return page ? { ...item, path: page.path, Icon: page.icon } : null
  }).filter(Boolean)
  const displayName = profile.displayName || 'Admin'
  const profilePicture = profile.avatarUrl || ''
  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  return (
    <article
      className="relative mb-6 overflow-hidden rounded-3xl border border-white/10 bg-zinc-950/80 backdrop-blur-xl"
      style={{ boxShadow: '0 20px 60px -20px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.08)' }}
    >
      {/* Chrome base, drifting ribbon and brushed grain (same treatment as the member card) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
        <div
          className="absolute inset-0"
          style={{
            backgroundColor: '#08090D',
            backgroundImage: 'linear-gradient(135deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 40%, rgba(0,0,0,0.35) 100%)',
          }}
        />
        <div
          className="hero-chrome-ribbon absolute inset-0 mix-blend-screen"
          style={{
            backgroundImage:
              'linear-gradient(125deg, transparent 15%, rgba(255,255,255,0.14) 32%, rgb(var(--byom-accent-rgb) / 0.24) 48%, rgba(168, 85, 247, 0.16) 62%, rgba(56, 189, 248, 0.16) 74%, transparent 88%)',
            backgroundSize: '240% 240%',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            opacity: 0.08,
            backgroundImage:
              'repeating-linear-gradient(45deg, rgba(255,255,255,0.8) 0px, rgba(255,255,255,0.8) 1px, transparent 1px, transparent 4px)',
          }}
        />
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-3xl border border-white/15" style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18)' }} />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          background: `linear-gradient(135deg,
            rgb(var(--byom-accent-rgb) / 0.1) 0%,
            rgba(139, 92, 246, 0.05) 50%,
            rgba(16, 185, 129, 0.1) 100%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-6xl font-black text-white/5"
        style={{ fontFamily: 'var(--font-display)' }}
      >
        B.Y.O.M
      </div>

      <div className="relative z-10 flex flex-col gap-6 p-5 md:flex-row md:items-center md:p-8">
        <div className="flex min-w-0 items-center gap-5 md:flex-1">
          <div className="relative h-20 w-20 shrink-0 md:h-24 md:w-24">
            {profilePicture ? (
              <img
                src={profilePicture}
                alt={displayName}
                className="relative z-10 h-full w-full rounded-full border-2 border-white/20 object-cover shadow-lg"
              />
            ) : (
              <div className="relative z-10 flex h-full w-full items-center justify-center rounded-full border-2 border-white/20 bg-gradient-to-br from-accent/50 to-midnight-950 font-display text-2xl font-bold text-white shadow-lg">
                {initials}
              </div>
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-full opacity-50 blur-xl"
              style={{ background: 'radial-gradient(circle, rgb(var(--byom-accent-rgb) / 0.3) 0%, transparent 70%)' }}
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-xl font-bold text-white md:text-2xl truncate">Welcome back, {displayName}</h2>
              {profile.verified && <VerifiedBadge className="h-5 w-5 shrink-0" />}
            </div>
            <p className="mt-2 text-sm text-zinc-300">
              Account type : <span className="font-medium text-white">Admin</span>
            </p>
            <p className="mt-2 text-sm text-zinc-400">Manage the platform, users and the sidebar from here.</p>
          </div>
        </div>

        {shortcuts.length > 0 && (
          <div className="w-full rounded-2xl border border-white/10 bg-white/[0.05] p-4 backdrop-blur-xl md:w-[360px] md:shrink-0">
            <div role="tablist" aria-label="Admin hub" className="mb-3 flex gap-1 rounded-xl bg-white/[0.04] p-1">
              {HUB_TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`hub-tab-${item.id}`}
                  aria-selected={tab === item.id}
                  aria-controls={`hub-panel-${item.id}`}
                  onClick={() => setTab(item.id)}
                  className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    tab === item.id ? 'bg-white/[0.12] text-white' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {tab === 'shortcuts' ? (
            <div role="tabpanel" id="hub-panel-shortcuts" aria-labelledby="hub-tab-shortcuts" className="grid grid-cols-2 gap-2">
              {shortcuts.map(({ id, label, path, Icon }) => (
                <Link
                  key={id}
                  to={path}
                  className="group flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-accent/40 hover:bg-white/[0.08] hover:text-white"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />}
                    <span className="truncate">{label}</span>
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-500 transition group-hover:text-accent" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              ))}
            </div>
            ) : (
              <div role="tabpanel" id="hub-panel-dev-notes" aria-labelledby="hub-tab-dev-notes">
                <AdminDevNotes />
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  )
}
