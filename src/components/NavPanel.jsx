import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { AudioWaveform, ChevronDown, ChevronUp, Box, Download, GripVertical, Layers, Lock, Music, Package, Puzzle, Sparkles, Star, Wrench, Zap } from 'lucide-react'
import { useAccount } from '../context/AccountContext'
import { useAuth } from '../context/AuthContext'
import { useDesktopPlugins } from '../context/DesktopPluginContext'
import { useDjPlugin } from '../context/DjPluginContext'
import { useNavigationOrder } from '../context/NavigationOrderContext'
import { useNotifications } from '../context/NotificationsContext'
import { useToast } from '../context/ToastContext'
import { WORKSPACES, getDefaultNavigationOrder, getMenuSectionDefinitions, getVisiblePages, resolveNavigationSections } from '../data/navigation'
import AdminSidebarMenu from './AdminSidebarMenu'

const LOCKED_MESSAGE = 'Feature locked — unlock via Admin'
const MENU_BUTTON = 'rounded-md px-2 py-1 text-[11px] font-medium text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100'
const DRAG_MIME = 'text/plain'

export default function NavPanel({ collapsed = false, onNavigate }) {
  const { isDJ } = useAccount()
  const { activeWorkspace, isAdmin } = useAuth()
  const { pluginStatus } = useDjPlugin()
  const { sections, sidebarSections, resolvePath, saveLayout } = useNavigationOrder()
  const { unreadCount, pulseKey } = useNotifications()
  const { notify } = useToast()
  const { pathname } = useLocation()
  const activeSectionId = resolvePath(pathname).section?.id ?? null
  const menuType = isDJ ? 'dj' : 'influencer'
  const [openSectionIds, setOpenSectionIds] = useState(() => (activeSectionId ? [activeSectionId] : []))
  const [trackedSectionId, setTrackedSectionId] = useState(activeSectionId)

  // Draft holds the full resolved menu (hidden items and admin folder included) so saving never drops them.
  const [isReordering, setIsReordering] = useState(false)
  const [draft, setDraft] = useState(null)
  
  // Filter sections based on account type (DJ vs Influencer)
  const filteredSections = sidebarSections.filter((section) => !section.adminOnly && (!section.djOnly && !section.influencerOnly || (isDJ && section.djOnly) || (!isDJ && section.influencerOnly)))
  
  const reorderSections = (draft ?? sections)
    .filter((section) => !section.adminOnly && !section.hidden && (!section.djOnly && !section.influencerOnly || (isDJ && section.djOnly) || (!isDJ && section.influencerOnly)))
    .map((section) => ({ ...section, pages: section.pages.filter((page) => !page.hidden && !page.userHidden) }))

  const startReordering = () => {
    setDraft(sections)
    setIsReordering(true)
  }

  const cancelReordering = () => {
    setIsReordering(false)
    setDraft(null)
  }

  const saveOrder = async () => {
    if (await saveLayout(menuType, draft, `Sidebar order saved for ${isDJ ? 'Artist / DJ' : 'Influencer'} accounts`)) cancelReordering()
  }

  // Restores default folder and page order for everyone. Names and visibility are kept.
  const resetOrder = async () => {
    const defaults = resolveNavigationSections(getDefaultNavigationOrder(menuType), getMenuSectionDefinitions(menuType))
    const currentSections = new Map(sections.map((section) => [section.id, section]))
    const currentPages = new Map(sections.flatMap((section) => section.pages).map((page) => [page.id, page]))
    const reset = defaults.map((section) => ({
      ...currentSections.get(section.id),
      pages: section.pages.map((page) => currentPages.get(page.id)),
    }))
    cancelReordering()
    await saveLayout(menuType, reset, `Default ${isDJ ? 'Artist / DJ' : 'Influencer'} menu order restored`)
  }

  const moveSection = (fromId, toId) => setDraft((list) => moveById(list, fromId, toId))

  const movePage = (sectionId, fromId, toId) =>
    setDraft((list) => list.map((section) => (section.id === sectionId ? { ...section, pages: moveById(section.pages, fromId, toId) } : section)))

  const isPageLocked = (page) => Boolean(page.requiresPlugin) && !pluginStatus?.[page.requiresPlugin]
  const isSectionLocked = (section) => {
    const gated = section.pages.filter((page) => page.requiresPlugin)
    return gated.length > 0 && gated.every(isPageLocked)
  }

  // Open the matching section when navigation moves into a different one.
  if (activeSectionId !== trackedSectionId) {
    setTrackedSectionId(activeSectionId)
    if (activeSectionId) {
      setOpenSectionIds((current) => (current.includes(activeSectionId) ? current : [...current, activeSectionId]))
    }
  }

  const toggleSection = (section) => {
    setOpenSectionIds((current) =>
      current.includes(section.id) ? current.filter((id) => id !== section.id) : [...current, section.id],
    )
  }

  if (activeWorkspace === WORKSPACES.ADMIN) {
    return <AdminSidebarMenu collapsed={collapsed} onNavigate={onNavigate} />
  }

  const header = collapsed || !isAdmin ? null : (
    <div className="mb-2 flex items-center justify-between gap-1 px-1">
      {isReordering ? (
        <div className="flex items-center gap-1">
          <button type="button" onClick={saveOrder} className={`${MENU_BUTTON} text-accent hover:bg-accent/10 hover:text-accent`}>
            Save Order
          </button>
          <button type="button" onClick={cancelReordering} className={MENU_BUTTON}>
            Cancel
          </button>
        </div>
      ) : (
        <button type="button" onClick={startReordering} className={MENU_BUTTON}>
          Reorder Menu
        </button>
      )}
      <button type="button" onClick={resetOrder} className={MENU_BUTTON}>
        Reset order
      </button>
    </div>
  )

  if (isReordering) {
    return (
      <nav aria-label="Main navigation" className="px-3 py-4">
        {header}
        <ReorderList sections={reorderSections} onMoveSection={moveSection} onMovePage={movePage} />
      </nav>
    )
  }

  return (
    <nav aria-label="Main navigation" className="px-3 py-4">
      {header}
      <ul className="space-y-1">
        {filteredSections.map((section, index) => {
          const Icon = section.icon
          const isActive = section.id === activeSectionId
          const isOpen = openSectionIds.includes(section.id) && !collapsed
          const pages = getVisiblePages(section, isDJ)
          const sectionLocked = isSectionLocked(section)

          return (
            <li key={section.id}>
              <button
                type="button"
                onClick={() => toggleSection(section)}
                aria-expanded={isOpen}
                aria-label={collapsed ? section.label : undefined}
                title={collapsed ? section.label : undefined}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-white/[0.06] hover:text-white ${
                  collapsed ? 'justify-center' : ''
                } ${sectionLocked ? 'opacity-45 text-zinc-500' : ''} ${
                  !sectionLocked && isActive ? 'bg-white/[0.06] text-white' : !sectionLocked ? 'text-zinc-400' : ''
                }`}
              >
                {collapsed && <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
                {!collapsed && (
                  <>
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{section.label}</span>
                    {section.id === 'notifications' && unreadCount > 0 && (
                      <span
                        key={pulseKey}
                        className="flex h-5 min-w-5 animate-badge-pop items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-zinc-950"
                        aria-label={`${unreadCount} unread`}
                      >
                        {unreadCount}
                      </span>
                    )}
                    {sectionLocked && (
                      <>
                        <Lock className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span className="rounded border border-white/10 px-1 text-[9px] tracking-wide uppercase">Locked</span>
                      </>
                    )}
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>

              {isOpen && (
                <ul className="mt-1 mb-2 ml-[22px] space-y-0.5 border-l border-white/10 pl-3">
                  {pages.map((page) => {
                    if (isPageLocked(page)) {
                      return (
                        <li key={page.id}>
                          <button
                            type="button"
                            aria-disabled="true"
                            onClick={() => notify(LOCKED_MESSAGE, 'info')}
                            className="flex w-full cursor-not-allowed items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs leading-snug text-zinc-500 opacity-45"
                          >
                            <Lock className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                            <span className="min-w-0 flex-1 truncate">{page.label}</span>
                            <span className="rounded border border-white/10 px-1 text-[9px] tracking-wide uppercase">Locked</span>
                          </button>
                        </li>
                      )
                    }

                    return (
                      <li key={page.id}>
                        <NavLink
                          to={page.path}
                          onClick={onNavigate}
                          className={({ isActive: pageActive }) => {
                            const highlighted = pageActive || Boolean(page.activePaths?.includes(pathname))
                            return `block rounded-lg px-2.5 py-1.5 text-xs leading-snug transition ${
                              highlighted ? 'bg-white/10 text-accent' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'
                            }`
                          }}
                        >
                          {page.label}
                        </NavLink>
                      </li>
                    )
                  })}
                </ul>
              )}
              {index === 0 && <PluginsFolder collapsed={collapsed} onNavigate={onNavigate} />}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

// Installed plugins are linked by slug. The manifest route is not used, so plugin data cannot point the app elsewhere.
const PLUGIN_ICONS = { Puzzle, Music, Box, Sparkles, Star, Package, Layers, Zap, Wrench, waveform: AudioWaveform }

function PluginIcon({ icon }) {
  // Image icons are public asset paths such as /plugins/byo-dj/byo-dj-insignia.png.
  if (typeof icon === 'string' && icon.startsWith('/')) {
    return <img src={icon} alt="" className="h-4 w-4 shrink-0 object-contain" />
  }
  const Icon = PLUGIN_ICONS[icon] ?? Puzzle
  return <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
}

function PluginLink({ to, icon, label, collapsed, onNavigate }) {
  return (
    <NavLink
      to={to}
      onClick={onNavigate}
      aria-label={collapsed ? label : undefined}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        `flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition ${
          isActive ? 'bg-white/10 text-accent' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'
        } ${collapsed ? 'justify-center' : ''}`
      }
    >
      <PluginIcon icon={icon} />
      {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
    </NavLink>
  )
}

// Top-level Plugins folder: fixed Install and My Plugins links, then only plugins the user owns and has installed.
function PluginsFolder({ collapsed, onNavigate }) {
  const { installed } = useDesktopPlugins()
  const [open, setOpen] = useState(true)
  const items = [...new Map(installed.map((plugin) => [plugin.slug, plugin])).values()].sort(
    (a, b) => (a.sidebar?.order ?? 0) - (b.sidebar?.order ?? 0),
  )

  return (
    <div className="mt-3 border-t border-white/10 pt-3">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={collapsed ? 'Plugins' : undefined}
        title={collapsed ? 'Plugins' : undefined}
        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-zinc-400 transition hover:bg-white/[0.06] hover:text-white ${
          collapsed ? 'justify-center' : ''
        }`}
      >
        <Puzzle className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1 truncate text-[13px] font-medium">Plugins</span>
            <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={1.75} aria-hidden="true" />
          </>
        )}
      </button>
      {open && (
        <ul className={`mt-1 space-y-0.5 ${collapsed ? '' : 'ml-[22px] border-l border-white/10 pl-3'}`}>
          <li>
            <PluginLink to="/plugins/install" icon={Download} label="Install New Plugin" collapsed={collapsed} onNavigate={onNavigate} />
          </li>
          <li>
            <PluginLink to="/plugins/my-plugins" icon={Package} label="My Plugins" collapsed={collapsed} onNavigate={onNavigate} />
          </li>
          {items.map((plugin) => (
            <li key={plugin.slug}>
              <PluginLink
                to={`/plugins/${encodeURIComponent(plugin.slug)}`}
                icon={plugin.sidebar?.icon}
                label={plugin.sidebar?.label || plugin.name}
                collapsed={collapsed}
                onNavigate={onNavigate}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function setDragPayload(event, payload) {
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData(DRAG_MIME, payload)
}

function readDragPayload(event) {
  return event.dataTransfer.getData(DRAG_MIME)
}

// Moves the item with fromId to the index of toId. Works on the full list, so hidden entries keep their place.
function moveById(items, fromId, toId) {
  const from = items.findIndex((item) => item.id === fromId)
  const to = items.findIndex((item) => item.id === toId)
  if (from < 0 || to < 0 || from === to) return items
  const next = [...items]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}

function MoveButtons({ label, canMoveUp, canMoveDown, onMoveUp, onMoveDown }) {
  const buttonClass =
    'rounded p-0.5 text-zinc-400 transition hover:bg-white/[0.08] hover:text-white disabled:opacity-30 disabled:hover:bg-transparent'
  return (
    <span className="flex shrink-0 items-center">
      <button type="button" aria-label={`Move ${label} up`} title="Move up" disabled={!canMoveUp} onClick={onMoveUp} className={buttonClass}>
        <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
      </button>
      <button type="button" aria-label={`Move ${label} down`} title="Move down" disabled={!canMoveDown} onClick={onMoveDown} className={buttonClass}>
        <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
      </button>
    </span>
  )
}

// Drag rows or use the arrows. Pages move only within their folder.
function ReorderList({ sections, onMoveSection, onMovePage }) {
  return (
    <ul className="space-y-1">
      {sections.map((section, sectionIndex) => (
        <li
          key={section.id}
          draggable
          onDragStart={(event) => setDragPayload(event, `section:${section.id}`)}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            const payload = readDragPayload(event)
            if (!payload.startsWith('section:')) return
            event.preventDefault()
            onMoveSection(payload.slice('section:'.length), section.id)
          }}
          className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-2"
        >
          <div className="flex items-center gap-2 px-1 py-1">
            <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-zinc-500" strokeWidth={1.75} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-zinc-200">{section.label}</span>
            <MoveButtons
              label={section.label}
              canMoveUp={sectionIndex > 0}
              canMoveDown={sectionIndex < sections.length - 1}
              onMoveUp={() => onMoveSection(section.id, sections[sectionIndex - 1].id)}
              onMoveDown={() => onMoveSection(section.id, sections[sectionIndex + 1].id)}
            />
          </div>
          <ul className="mt-1 space-y-0.5 pl-6">
            {section.pages.map((page, pageIndex) => (
              <li
                key={page.id}
                draggable
                onDragStart={(event) => {
                  event.stopPropagation()
                  setDragPayload(event, `page:${section.id}:${page.id}`)
                }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  const [kind, sectionId, fromPageId] = readDragPayload(event).split(':')
                  if (kind !== 'page' || sectionId !== section.id) return
                  event.preventDefault()
                  event.stopPropagation()
                  onMovePage(section.id, fromPageId, page.id)
                }}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-white/[0.04]"
              >
                <GripVertical className="h-3.5 w-3.5 shrink-0 cursor-grab text-zinc-500" strokeWidth={1.75} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-xs text-zinc-300">{page.label}</span>
                <MoveButtons
                  label={page.label}
                  canMoveUp={pageIndex > 0}
                  canMoveDown={pageIndex < section.pages.length - 1}
                  onMoveUp={() => onMovePage(section.id, page.id, section.pages[pageIndex - 1].id)}
                  onMoveDown={() => onMovePage(section.id, page.id, section.pages[pageIndex + 1].id)}
                />
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}
