import { useEffect, useState } from 'react'
import { Download, Menu, MessageSquareWarning, PanelLeftClose, PanelLeftOpen, Shield, X } from 'lucide-react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import ProfileMenu from './ProfileMenu'
import { useAccount } from '../context/AccountContext'
import { useAppConfig } from '../context/AppConfigContext'
import { useAdmin } from '../context/AdminContext'
import { useAdminProfile } from '../context/AdminProfileContext'
import { useAuth } from '../context/AuthContext'
import { toHref } from '../lib/media'
import { builderLink } from '../lib/profileBuilder'
import { ACCOUNT_TYPE_LABELS } from '../lib/accountLabels'
import { ADMIN_DEFAULT_PATH, DEFAULT_PATH, WORKSPACES } from '../data/navigation'
import NavPanel from './NavPanel'
import MobileHeader from './MobileHeader'
import MobileTabBar from './MobileTabBar'
import TopBar from './TopBar'
import VerifiedBadge from './VerifiedBadge'
import GigReminderPopup from './GigReminderPopup'
import BrandLogo from './BrandLogo'
import { isDesktopApp, isNativeApp } from '../utils/platform'
import BetaFeedbackModal from './BetaFeedbackModal'
import { GlobalBackButtonSlot } from './GlobalBackButton'

const DESKTOP_QUERY = '(min-width: 1024px)'
const COMPACT_PILL = 'flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/[0.06] bg-white/[0.03] px-2 py-1.5 text-xs text-white/60 transition hover:text-white'

// The sidebar is a slide-over drawer below lg, so the collapsed preference only applies on desktop.
function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia(DESKTOP_QUERY).matches)
  useEffect(() => {
    const query = window.matchMedia(DESKTOP_QUERY)
    const update = () => setIsDesktop(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return isDesktop
}

export default function AppShell() {
  const { isDJ, brandKit, isVerified } = useAccount()
  const { settings, adminCard } = useAdmin()
  const { profile } = useAdminProfile()
  const { hideTopGlassBar } = useAppConfig()
  const { logout, isAdmin, activeWorkspace, switchWorkspace } = useAuth()
  const navigate = useNavigate()
  // Desktop plugin routes (/plugins/<id>) render edge-to-edge so the plugin iframe can fill the viewport.
  const { pathname } = useLocation()
  const isPluginRoute = pathname.startsWith('/plugins/')
  const [collapsedPreference, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const isDesktop = useIsDesktop()
  const collapsed = collapsedPreference && isDesktop

  useEffect(() => {
    document.body.style.overflow = mobileOpen && !isDesktop ? 'hidden' : ''
  }, [mobileOpen, isDesktop])
  const isAdminWorkspace = activeWorkspace === WORKSPACES.ADMIN
  const switchLabel = isAdminWorkspace ? `Switch to ${brandKit.displayName}` : 'Switch to B.Y.O.M Admin'

  const handleSignOut = () => {
    setMobileOpen(false)
    logout()
    navigate('/login', { replace: true })
  }

  const handleSwitch = (workspace) => {
    setMobileOpen(false)
    switchWorkspace(workspace)
    navigate(workspace === WORKSPACES.ADMIN ? ADMIN_DEFAULT_PATH : DEFAULT_PATH)
  }

  const announcement = settings.announcement

  const initial = brandKit.displayName.charAt(0)
  const CollapseIcon = collapsed ? PanelLeftOpen : PanelLeftClose

  return (
    <div className="min-h-dvh overflow-x-clip">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top,rgb(148_163_184/0.05),transparent_60%)]"
      />

      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        className={`fixed ${isDesktopApp ? 'top-9 bottom-0' : 'inset-y-0'} left-0 z-50 flex w-72 flex-col border-r border-white/10 bg-[#09090B]/95 backdrop-blur-2xl transition-transform duration-300 lg:z-40 lg:border-[var(--glass-edge)] lg:bg-[var(--glass-fill)] lg:[backdrop-filter:blur(var(--glass-blur))] lg:transition-[width] ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 ${collapsed ? 'lg:w-20' : 'lg:w-64'}`}
      >
        <div
          className={`flex h-20 shrink-0 items-center border-b border-white/10 px-4 ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {!collapsed && (
            <Link to="/overview/home" className="flex min-w-0 items-center" aria-label="B.Y.O.M home">
              <BrandLogo height={36} />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/[0.06] hover:text-white lg:flex"
          >
            <CollapseIcon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-zinc-300 transition hover:bg-white/[0.06] hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <NavPanel collapsed={collapsed} onNavigate={() => setMobileOpen(false)} />
          <div className="flex gap-1.5 px-3 pb-3">
            {!isNativeApp && (
              <Link to="/download" onClick={() => setMobileOpen(false)} title="Get the App" aria-label="Get the App" className={COMPACT_PILL}>
                <Download className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />{!collapsed && <span className="truncate">Get the App</span>}
              </Link>
            )}
            {isNativeApp && (
              <button type="button" onClick={() => { setFeedbackOpen(true); setMobileOpen(false) }} title="Report Bug / Beta Feedback" aria-label="Report Bug / Beta Feedback" className={COMPACT_PILL}>
                <MessageSquareWarning className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />{!collapsed && <span className="truncate">Report Bug</span>}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-white/10 p-3">
          <ProfileMenu
            placement="up"
            className="w-full"
            onNavigate={() => setMobileOpen(false)}
            editProfileTo={isAdminWorkspace ? '/admin/profile' : builderLink('identity')}
            editProfileLabel={isAdminWorkspace ? 'Admin Profile' : 'Profile & Card Builder'}
            viewProfileTo={isAdminWorkspace ? `/card/${adminCard.slug}` : '/overview/card-snapshot'}
            name={isAdminWorkspace ? profile.displayName : brandKit.displayName}
            handle={isAdminWorkspace ? profile.username : brandKit.username}
            roleLabel={isAdminWorkspace ? profile.roleLabel : isDJ ? ACCOUNT_TYPE_LABELS.dj : ACCOUNT_TYPE_LABELS.influencer}
            isAdmin={isAdmin}
            isAdminWorkspace={isAdminWorkspace}
            switchLabel={switchLabel}
            onSwitch={() => handleSwitch(isAdminWorkspace ? WORKSPACES.PERSONAL : WORKSPACES.ADMIN)}
            onSignOut={handleSignOut}
          >
          <div
            className={`flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-2 transition hover:bg-white/[0.06] ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            {isAdminWorkspace ? (
              (profile.avatarUrl || adminCard.profilePicture) ? (
                <img src={profile.avatarUrl || adminCard.profilePicture} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
              ) : (
                <div
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/[0.06] text-white"
                >
                  <Shield className="h-4 w-4" strokeWidth={1.75} />
                </div>
              )
            ) : brandKit.profilePicture ? (
              <img
                src={brandKit.profilePicture}
                alt=""
                className="h-8 w-8 shrink-0 rounded-full object-cover"
              />
            ) : (
              <div
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white font-display text-xs font-semibold text-zinc-950"
              >
                {initial}
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0">
                <p className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-white">
                  <span className="truncate">{isAdminWorkspace ? profile.displayName : brandKit.displayName}</span>
                  {isAdminWorkspace && profile.verified && <VerifiedBadge className="h-3.5 w-3.5 shrink-0" />}
                  {isVerified && !isAdminWorkspace && <VerifiedBadge className="h-3.5 w-3.5 shrink-0" />}
                </p>
                <p className="truncate text-[11px] text-zinc-400">
                  {isAdminWorkspace ? profile.roleLabel : isDJ ? ACCOUNT_TYPE_LABELS.dj : ACCOUNT_TYPE_LABELS.influencer}
                </p>
              </div>
            )}
          </div>
          </ProfileMenu>
        </div>
      </aside>

      <div className={`flex min-h-dvh min-w-0 flex-col transition-[padding] duration-300 ${collapsed ? 'lg:pl-20' : 'lg:pl-64'}`}>

        {announcement.enabled && announcement.text && (
          <div role="status" className="break-words border-b border-white/10 bg-white/[0.04] px-4 py-2 text-center text-xs text-zinc-200 md:px-8">
            {announcement.link ? (
              <a href={toHref(announcement.link)} target="_blank" rel="noreferrer" className="underline hover:text-white">
                {announcement.text}
              </a>
            ) : (
              announcement.text
            )}
          </div>
        )}
        <MobileHeader
          isAdmin={isAdmin}
          isAdminWorkspace={isAdminWorkspace}
          switchLabel={switchLabel}
          onSwitch={() => handleSwitch(isAdminWorkspace ? WORKSPACES.PERSONAL : WORKSPACES.ADMIN)}
          onSignOut={handleSignOut}
        />
        {hideTopGlassBar ? (
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            title="Open menu"
            className="fixed left-4 top-4 z-30 hidden h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#111114]/80 text-white/70 backdrop-blur-xl transition hover:text-white md:flex lg:hidden"
          >
            <Menu size={16} />
          </button>
        ) : (
          <TopBar onMenu={() => setMobileOpen(true)} />
        )}

        <main
          className={
            isPluginRoute
              ? 'flex min-h-0 w-full min-w-0 flex-1 flex-col p-0'
              : `mx-auto w-full min-w-0 max-w-[1400px] flex-1 px-4 ${isDesktopApp ? 'pt-[3.75rem]' : 'pt-6'} pb-28 md:px-8 md:pb-12`
          }
        >
          {/* Plugin routes get a non-overlapping toolbar row above the full-bleed iframe instead of a floating fixed pill. */}
          <GlobalBackButtonSlot
            className={`${isPluginRoute ? 'flex shrink-0 gap-2 px-3 pt-3' : ''} ${hideTopGlassBar ? 'md:pl-12 lg:pl-0' : ''}`}
          />
          <Outlet />
        </main>

        {isDJ && !isAdminWorkspace && <GigReminderPopup />}
      </div>

      <MobileTabBar
        isAdminWorkspace={isAdminWorkspace}
        isNativeApp={isNativeApp}
        onReportBug={() => setFeedbackOpen(true)}
        adminProfile={
          isAdminWorkspace
            ? { name: profile.displayName, role: profile.roleLabel, avatarUrl: profile.avatarUrl || adminCard.profilePicture }
            : null
        }
      />
      {feedbackOpen && <BetaFeedbackModal onClose={() => setFeedbackOpen(false)} />}
    </div>
  )
}
