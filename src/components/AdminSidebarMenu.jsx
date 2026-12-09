import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { ChevronDown, ChevronUp, Command, GripVertical } from 'lucide-react'
import { useNavigationOrder } from '../context/NavigationOrderContext'
import { movePageTo, moveSectionTo } from '../lib/adminNav'
import { useAdminAccess } from '../hooks/useAdminAccess'

const MENU_BUTTON = 'rounded-md px-2 py-1 text-[11px] font-medium text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100'
const DRAG_MIME = 'text/plain'

function MoveArrows({ label, canMoveUp, canMoveDown, onMoveUp, onMoveDown }) {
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

// Admin sidebar: config-driven folders with a reorder mode (drag or arrows). Saved to admin_nav_config.
export default function AdminSidebarMenu({ collapsed = false, onNavigate }) {
  const { pathname } = useLocation()
  const { isCommandCenterAllowed } = useAdminAccess()
  const { adminFolders, adminSidebarFolders, saveAdminLayout, resetAdminLayout } = useNavigationOrder()
  const [isReordering, setIsReordering] = useState(false)
  const [draft, setDraft] = useState(null)
  // Manual open/close choices per folder. Folders without a choice follow the current route.
  const [openOverrides, setOpenOverrides] = useState({})

  const activeFolderId =
    adminSidebarFolders.find((folder) => folder.pages.some((page) => pathname.startsWith(page.path)))?.id ?? null
  const isFolderOpen = (folder) => openOverrides[folder.id] ?? folder.id === activeFolderId

  const startReordering = () => {
    setDraft(adminFolders)
    setIsReordering(true)
  }

  const cancelReordering = () => {
    setIsReordering(false)
    setDraft(null)
  }

  const saveOrder = async () => {
    if (await saveAdminLayout(draft, 'Admin sidebar order saved')) cancelReordering()
  }

  const resetOrder = async () => {
    cancelReordering()
    await resetAdminLayout()
  }

  const dragStart = (event, payload) => {
    event.stopPropagation()
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData(DRAG_MIME, payload)
  }

  const dropOnFolder = (event, folder) => {
    const payload = event.dataTransfer.getData(DRAG_MIME)
    if (payload.startsWith('folder:')) {
      event.preventDefault()
      const fromId = payload.slice('folder:'.length)
      setDraft((list) => moveSectionTo(list, fromId, folder.id, 'before'))
    } else if (payload.startsWith('page:')) {
      event.preventDefault()
      const pageId = payload.slice('page:'.length)
      setDraft((list) => movePageTo(list, pageId, folder.id, null, 'after'))
    }
  }

  const dropOnPage = (event, folder, page) => {
    const payload = event.dataTransfer.getData(DRAG_MIME)
    if (!payload.startsWith('page:')) return
    event.preventDefault()
    event.stopPropagation()
    const pageId = payload.slice('page:'.length)
    setDraft((list) => movePageTo(list, pageId, folder.id, page.id, 'before'))
  }

  const renderLink = (page, nested = false) => {
    const Icon = page.icon
    return (
      <li key={page.id}>
        <NavLink
          to={page.path}
          onClick={onNavigate}
          aria-label={collapsed ? page.label : undefined}
          title={collapsed ? page.label : undefined}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl py-2.5 text-[13px] font-medium transition hover:bg-white/[0.06] hover:text-white ${
              nested && !collapsed ? 'pr-3 pl-9' : 'px-3'
            } ${collapsed ? 'justify-center' : ''} ${isActive ? 'bg-white/[0.06] text-white' : 'text-zinc-400'}`
          }
        >
          {Icon && <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
          {!collapsed && <span className="truncate">{page.label}</span>}
        </NavLink>
      </li>
    )
  }

  const renderCommandCenterLink = () => isCommandCenterAllowed && (
    <li className="mb-2">
      <NavLink
        to="/command-center"
        onClick={onNavigate}
        title={collapsed ? 'Command Center' : undefined}
        className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl border px-3 text-[13px] font-semibold transition ${collapsed ? 'justify-center' : ''} ${isActive ? 'border-accent/40 bg-accent/[0.14] text-white' : 'border-accent/25 bg-accent/[0.08] text-zinc-100 hover:border-accent/50 hover:bg-accent/[0.14]'}`}
      >
        <Command className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.8} aria-hidden="true" />
        {!collapsed && <span>Command Center</span>}
      </NavLink>
    </li>
  )

  if (collapsed) {
    return (
      <nav aria-label="Admin navigation" className="px-3 py-4">
        <ul className="space-y-1">{renderCommandCenterLink()}{adminSidebarFolders.flatMap((folder) => folder.pages).map((page) => renderLink(page))}</ul>
      </nav>
    )
  }

  if (isReordering) {
    return (
      <nav aria-label="Admin navigation" className="px-3 py-4">
        <ul className="mb-2">{renderCommandCenterLink()}</ul>
        <div className="mb-2 flex items-center justify-between gap-1 px-1">
          <div className="flex items-center gap-1">
            <button type="button" onClick={saveOrder} className={`${MENU_BUTTON} text-accent hover:bg-accent/10 hover:text-accent`}>
              Save Order
            </button>
            <button type="button" onClick={cancelReordering} className={MENU_BUTTON}>
              Cancel
            </button>
          </div>
          <button type="button" onClick={resetOrder} className={MENU_BUTTON}>
            Reset order
          </button>
        </div>
        <ul className="space-y-1">
          {draft.map((folder, folderIndex) => (
            <li
              key={folder.id}
              draggable
              onDragStart={(event) => dragStart(event, `folder:${folder.id}`)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => dropOnFolder(event, folder)}
              className={`rounded-xl border border-white/[0.06] bg-white/[0.02] p-2 ${folder.hidden ? 'opacity-50' : ''}`}
            >
              <div className="flex items-center gap-2 px-1 py-1">
                <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-zinc-500" strokeWidth={1.75} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-zinc-200">{folder.label}</span>
                <MoveArrows
                  label={folder.label}
                  canMoveUp={folderIndex > 0}
                  canMoveDown={folderIndex < draft.length - 1}
                  onMoveUp={() => setDraft((list) => moveSectionTo(list, folder.id, draft[folderIndex - 1].id, 'before'))}
                  onMoveDown={() => setDraft((list) => moveSectionTo(list, folder.id, draft[folderIndex + 1].id, 'after'))}
                />
              </div>
              <ul className="mt-1 space-y-0.5 pl-6">
                {folder.pages.map((page, pageIndex) => (
                  <li
                    key={page.id}
                    draggable
                    onDragStart={(event) => dragStart(event, `page:${page.id}`)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => dropOnPage(event, folder, page)}
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-white/[0.04]"
                  >
                    <GripVertical className="h-3.5 w-3.5 shrink-0 cursor-grab text-zinc-500" strokeWidth={1.75} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-xs text-zinc-300">{page.label}</span>
                    <MoveArrows
                      label={page.label}
                      canMoveUp={pageIndex > 0}
                      canMoveDown={pageIndex < folder.pages.length - 1}
                      onMoveUp={() =>
                        setDraft((list) => movePageTo(list, page.id, folder.id, folder.pages[pageIndex - 1].id, 'before'))
                      }
                      onMoveDown={() =>
                        setDraft((list) => movePageTo(list, page.id, folder.id, folder.pages[pageIndex + 1].id, 'after'))
                      }
                    />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </nav>
    )
  }

  return (
    <nav aria-label="Admin navigation" className="px-3 py-4">
      <div className="mb-2 flex items-center justify-between gap-1 px-1">
        <button type="button" onClick={startReordering} className={MENU_BUTTON}>
          Reorder Menu
        </button>
        <button type="button" onClick={resetOrder} className={MENU_BUTTON}>
          Reset order
        </button>
      </div>
      <p className="px-3 pb-2 text-[10px] tracking-wide text-zinc-500 uppercase">Admin tools</p>
      <ul className="space-y-1">
        {renderCommandCenterLink()}
        {adminSidebarFolders.map((folder) => {
          const open = isFolderOpen(folder)
          const active = folder.id === activeFolderId
          return (
            <li key={folder.id}>
              <button
                type="button"
                onClick={() => setOpenOverrides((current) => ({ ...current, [folder.id]: !open }))}
                aria-expanded={open}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition hover:bg-white/[0.06] hover:text-white ${
                  active ? 'text-white' : 'text-zinc-400'
                }`}
              >
                <span className="flex-1 truncate text-left">{folder.label}</span>
                {open ? (
                  <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
              {open && <ul className="mt-1 space-y-1">{folder.pages.map((page) => renderLink(page, true))}</ul>}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
