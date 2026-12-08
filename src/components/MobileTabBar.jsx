import { useState } from 'react'
import { ArrowLeftRight, CalendarDays, Clapperboard, House, LogOut, Menu, Receipt, X } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAccount } from '../context/AccountContext'
import { useNavigationOrder } from '../context/NavigationOrderContext'
import { getVisiblePages } from '../data/navigation'

// Each tab opens a submenu sheet for its section. Sections without a tab appear under More.
const TABS = [
  { label: 'Overview', sectionId: 'overview', icon: House },
  { label: 'Media Kit', sectionId: 'media', icon: Clapperboard },
  { label: 'Bookings', sectionId: 'booking', icon: CalendarDays },
  { label: 'Invoices', sectionId: 'invoices', icon: Receipt },
]
const TAB_SECTION_IDS = TABS.map((tab) => tab.sectionId)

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

export default function MobileTabBar({ isAdminWorkspace, isAdmin, switchLabel, onSwitch, onSignOut }) {
  const { pathname } = useLocation()
  const { isDJ } = useAccount()
  const { sidebarSections: sections, resolvePath } = useNavigationOrder()
  const [openSheet, setOpenSheet] = useState(null)

  const close = () => setOpenSheet(null)
  const toggle = (key) => setOpenSheet((current) => (current === key ? null : key))
  const activeSectionId = resolvePath(pathname).section?.id
  
  // Filter sections based on account type (DJ vs Influencer) and visibility
  const isInfluencer = !isDJ
  const visibleSections = sections.filter(
    (section) => 
      !section.adminOnly && 
      (!section.djOnly && !section.influencerOnly || (isDJ && section.djOnly) || (isInfluencer && section.influencerOnly))
  )

  const tabSection = TAB_SECTION_IDS.includes(openSheet)
    ? visibleSections.find((section) => section.id === openSheet)
    : null

  // Admin workspace: More lists admin sections. Personal workspace: More lists every section without a tab.
  const moreSections = visibleSections.filter((section) =>
    isAdminWorkspace ? section.adminOnly : !section.adminOnly && !TAB_SECTION_IDS.includes(section.id)
  )

  return (
    <>
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-white/10 bg-black/80 px-2 pt-1.5 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      >
        {!isAdminWorkspace &&
          TABS.map(({ label, sectionId, icon: Icon }) => {
            const isActive = activeSectionId === sectionId
            const isOpen = openSheet === sectionId
            return (
              <button
                key={sectionId}
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggle(sectionId)}
                className={tabClass(isActive || isOpen)}
              >
                <span
                  className={`flex h-7 w-14 items-center justify-center rounded-full transition ${
                    isActive || isOpen ? 'bg-white/10' : ''
                  }`}
                >
                  <Icon className="h-5 w-5" strokeWidth={isActive || isOpen ? 2 : 1.75} aria-hidden="true" />
                </span>
                {label}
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

          <SheetGroup label="Account">
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  close()
                  onSwitch()
                }}
                className={sheetItemClass(false)}
              >
                <ArrowLeftRight className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate">{switchLabel}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                close()
                onSignOut()
              }}
              className={`${sheetItemClass(false)} text-rose-300 hover:text-rose-200`}
            >
              <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="truncate">Sign out</span>
            </button>
          </SheetGroup>
        </Sheet>
      )}
    </>
  )
}
