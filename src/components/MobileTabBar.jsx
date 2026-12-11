import { useState } from 'react'
import { Download, Gauge, Menu, MessageSquareWarning, MonitorPlay, Shield, SlidersHorizontal, Users, X } from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAccount } from '../context/AccountContext'
import { useNavigationOrder } from '../context/NavigationOrderContext'
import { getVisiblePages } from '../data/navigation'

const ADMIN_TABS = [
  { to: '/admin/home', label: 'Home', icon: Gauge },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/homepage', label: 'Homepage', icon: MonitorPlay },
  { to: '/admin/studio', label: 'Studio', icon: SlidersHorizontal },
]

const COMPACT_ACTION_CLASS =
  'flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-white/[0.06] bg-white/[0.03] px-2 py-1.5 text-xs text-white/60 transition hover:text-white'

const tabClass = (isActive) =>
  `flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition ${
    isActive ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
  }`

const sheetItemClass = (isActive) =>
  `flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm transition ${
    isActive ? 'bg-white/10 text-white' : 'text-zinc-300 hover:bg-white/5 hover:text-white'
  }`

// Frosted-glass sheet anchored above the bottom bar. Mobile only.
function Sheet({ title, onClose, children }) {
  return (
    <>
      <button type="button" aria-label="Close menu" onClick={onClose} className="fixed inset-0 z-40 bg-black/50 md:hidden" />
      <div
        role="dialog"
        aria-label={title}
        className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 flex max-h-[70dvh] flex-col overflow-hidden rounded-3xl border border-white/10 bg-black/75 shadow-2xl shadow-black/60 backdrop-blur-xl md:hidden"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <h2 className="font-display text-sm font-semibold text-white">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto overscroll-contain p-2">{children}</div>
      </div>
    </>
  )
}

function SheetLink({ to, label, icon: Icon, onNavigate }) {
  return (
    <NavLink to={to} onClick={onNavigate} className={({ isActive }) => sheetItemClass(isActive)}>
      {Icon && <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
      <span className="truncate">{label}</span>
    </NavLink>
  )
}

function SheetGroup({ label, children }) {
  return (
    <div className="mt-1 first:mt-0">
      <p className="px-3 pt-3 pb-1 text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">{label}</p>
      {children}
    </div>
  )
}

export default function MobileTabBar({ isAdminWorkspace, isNativeApp, onReportBug, adminProfile }) {
  const { pathname } = useLocation()
  const { isDJ } = useAccount()
  const { sidebarSections, adminSidebarFolders, resolvePath } = useNavigationOrder()
  const sections = isAdminWorkspace ? adminSidebarFolders : sidebarSections
  const [openSheet, setOpenSheet] = useState(null)

  const close = () => setOpenSheet(null)
  const toggle = (key) => setOpenSheet((current) => (current === key ? null : key))
  const activeSectionId = resolvePath(pathname).section?.id
  
  // Keep the mobile shortcuts aligned with the active account-type menu. All remaining
  // role sections, and all Admin Studio folders, stay available from More.
  const tabSections = isAdminWorkspace ? [] : sections.slice(0, 4)
  const tabSectionIds = tabSections.map((section) => section.id)
  const tabSection = tabSections.find((section) => section.id === openSheet) ?? null
  const moreSections = isAdminWorkspace ? sections : sections.filter((section) => !tabSectionIds.includes(section.id))

  return (
    <>
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-white/10 bg-black/80 px-2 pt-1.5 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      >
        {isAdminWorkspace &&
          ADMIN_TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <NavLink key={tab.to} to={tab.to} onClick={close} className={({ isActive }) => tabClass(isActive)}>
                {({ isActive }) => (
                  <>
                    <span className={`flex h-7 w-14 items-center justify-center rounded-full transition ${isActive ? 'bg-white/10' : ''}`}>
                      <Icon className="h-5 w-5" strokeWidth={isActive ? 2 : 1.75} aria-hidden="true" />
                    </span>
                    {tab.label}
                  </>
                )}
              </NavLink>
            )
          })}
        {!isAdminWorkspace &&
          tabSections.map((section) => {
            const Icon = section.icon
            if (section.link) {
              return (
                <NavLink key={section.id} to={section.pages[0].path} onClick={close} className={({ isActive }) => tabClass(isActive)}>
                  {({ isActive }) => (
                    <>
                      <span className={`flex h-7 w-14 items-center justify-center rounded-full transition ${isActive ? 'bg-white/10' : ''}`}>
                        <Icon className="h-5 w-5" strokeWidth={isActive ? 2 : 1.75} aria-hidden="true" />
                      </span>
                      {section.label}
                    </>
                  )}
                </NavLink>
              )
            }
            const isActive = activeSectionId === section.id
            const isOpen = openSheet === section.id
            return (
              <button
                key={section.id}
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggle(section.id)}
                className={tabClass(isActive || isOpen)}
              >
                <span
                  className={`flex h-7 w-14 items-center justify-center rounded-full transition ${
                    isActive || isOpen ? 'bg-white/10' : ''
                  }`}
                >
                  <Icon className="h-5 w-5" strokeWidth={isActive || isOpen ? 2 : 1.75} aria-hidden="true" />
                </span>
                {section.label}
              </button>
            )
          })}
        <button
          type="button"
          aria-expanded={openSheet === 'more'}
          onClick={() => toggle('more')}
          className={tabClass(openSheet === 'more')}
        >
          <span
            className={`flex h-7 w-14 items-center justify-center rounded-full transition ${
              openSheet === 'more' ? 'bg-white/10' : ''
            }`}
          >
            <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          More
        </button>
      </nav>

      {tabSection && (
        <Sheet title={tabSection.label} onClose={close}>
          {getVisiblePages(tabSection, isDJ).map((page) => (
            <SheetLink key={page.id} to={page.path} label={page.label} icon={page.icon} onNavigate={close} />
          ))}
        </Sheet>
      )}

      {openSheet === 'more' && (
        <Sheet title="More" onClose={close}>
          {moreSections.map((section) => {
            const pages = getVisiblePages(section, isDJ)
            if (pages.length === 0) return null
            return (
              <SheetGroup key={section.id} label={section.label}>
                {pages.map((page) => (
                  <SheetLink key={page.id} to={page.path} label={page.label} icon={page.icon} onNavigate={close} />
                ))}
              </SheetGroup>
            )
          })}

          <div className="mt-2 grid grid-cols-2 gap-2 border-t border-white/10 p-2">
            {!isNativeApp && (
              <Link to="/download" onClick={close} aria-label="Get the App" className={COMPACT_ACTION_CLASS}>
                <Download className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                Get the App
              </Link>
            )}
            <button type="button" onClick={() => { close(); onReportBug?.() }} aria-label="Report Bug / Beta Feedback" className={COMPACT_ACTION_CLASS}>
              <MessageSquareWarning className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              Report Bug
            </button>
          </div>

          {isAdminWorkspace && adminProfile && (
            <div className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-2">
              {adminProfile.avatarUrl ? (
                <img src={adminProfile.avatarUrl} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
              ) : (
                <div aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/[0.06] text-white">
                  <Shield className="h-4 w-4" strokeWidth={1.75} />
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">{adminProfile.name}</p>
                <p className="truncate text-[11px] text-zinc-400">{adminProfile.role}</p>
              </div>
            </div>
          )}
        </Sheet>
      )}
    </>
  )
}
