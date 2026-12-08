import { Bell, Disc3, Menu, Shield, Sparkles } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { ACCOUNT_TYPES, useAccount } from '../context/AccountContext'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../context/NotificationsContext'
import { WORKSPACES } from '../data/navigation'
import { useNavigationOrder } from '../context/NavigationOrderContext'
import { ACCOUNT_TYPE_LABELS } from '../lib/accountLabels'

export const ACCOUNT_OPTIONS = [
  { value: ACCOUNT_TYPES.DJ, label: ACCOUNT_TYPE_LABELS.dj, icon: Disc3 },
  { value: ACCOUNT_TYPES.INFLUENCER, label: ACCOUNT_TYPE_LABELS.influencer, icon: Sparkles },
]

export default function TopBar({ onMenu }) {
  const { accountType, setAccountType } = useAccount()
  const { activeWorkspace } = useAuth()
  const { pathname } = useLocation()
  const { unreadCount, pulseKey } = useNotifications()
  const { section, page } = useNavigationOrder().resolvePath(pathname)
  const title = page?.label ?? section?.label ?? 'Dashboard'

  return (
    <header className="sticky top-4 z-30 mx-4 mt-4 hidden h-14 items-center gap-3 rounded-2xl border border-[var(--glass-edge)] bg-[var(--glass-fill)] px-3 [backdrop-filter:blur(var(--glass-blur))] md:mx-8 md:flex sm:gap-4 sm:px-4">

      <button
        type="button"
        onClick={onMenu}
        aria-label="Open navigation"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-zinc-300 transition hover:bg-white/[0.06] hover:text-white lg:hidden"
      >
        <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      </button>

      <div className="min-w-0 flex-1 truncate text-sm">
        {page && section && <span className="hidden text-zinc-500 sm:inline">{section.label} / </span>}
        <span className="font-display font-semibold text-white">{title}</span>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
        {activeWorkspace === WORKSPACES.ADMIN ? (
          <span className="hidden items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium tracking-wide text-white sm:inline-flex">
            <Shield className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            B.Y.O.M ADMIN MODE
          </span>
        ) : (
        <div className="flex rounded-full border border-white/10 bg-white/[0.03] p-1" role="group" aria-label="Account type">
          {ACCOUNT_OPTIONS.map((option) => {
            const Icon = option.icon
            const isActive = accountType === option.value
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => setAccountType(option.value)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  isActive ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                <span className="hidden whitespace-nowrap sm:inline">{option.label}</span>
              </button>
            )
          })}
        </div>
        )}

        <Link
          to="/notifications/bookings"
          aria-label={`Notifications, ${unreadCount} unread`}
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-zinc-400 transition hover:bg-white/[0.06] hover:text-white sm:h-9 sm:w-9"
        >
          <Bell className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
          {unreadCount > 0 && (
            <span
              key={pulseKey}
              className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 animate-badge-pop items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-zinc-950"
            >
              {unreadCount}
            </span>
          )}
        </Link>
      </div>
    </header>
  )
}
