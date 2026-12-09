import { Bell, Command, Menu, Shield } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useAccount } from '../context/AccountContext'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../context/NotificationsContext'
import { WORKSPACES } from '../data/navigation'
import { useNavigationOrder } from '../context/NavigationOrderContext'
import { ACCOUNT_TYPE_LABELS } from '../lib/accountLabels'
import { useAdminAccess } from '../hooks/useAdminAccess'

export default function TopBar({ onMenu }) {
  const { accountType } = useAccount()
  const { activeWorkspace } = useAuth()
  const { isCommandCenterAllowed } = useAdminAccess()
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
        {isCommandCenterAllowed && (
          <Link to="/command-center" className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-accent/25 bg-accent/[0.08] px-3 text-xs font-semibold text-white transition hover:border-accent/50 hover:bg-accent/[0.14]">
            <Command className="h-3.5 w-3.5 text-accent" />
            Command Center
          </Link>
        )}
        {activeWorkspace === WORKSPACES.ADMIN ? (
          <span className="hidden items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium tracking-wide text-white sm:inline-flex">
            <Shield className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            B.Y.O.M ADMIN MODE
          </span>
        ) : (
          <span className="hidden items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium tracking-wide text-zinc-300 sm:inline-flex">
            Account type: <span className="text-white">{ACCOUNT_TYPE_LABELS[accountType]}</span>
          </span>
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
