import { useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, Eye, EyeOff, GripVertical, Pencil, Plus, RotateCcw, Save, Undo2 } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import Segmented from '../../components/Segmented'
import { useAppConfig } from '../../context/AppConfigContext'
import { useNavigationOrder } from '../../context/NavigationOrderContext'
import { getMenuSectionDefinitions, resolveNavigationSections, serializeNavigationLayout } from '../../data/navigation'
import {
  createFolder,
  customMenuPage,
  getDefaultAdminLayout,
  movePageTo,
  moveSectionTo,
  resolveAdminFolders,
  serializeAdminLayout,
  CUSTOM_PAGE_PREFIX,
} from '../../lib/adminNav'
import { FIELD_INPUT } from '../../lib/classes'

const MENU_DJ = 'dj'
const MENU_INFLUENCER = 'influencer'
const MENU_ADMIN = 'admin'

const ICON_BUTTON =
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-zinc-400 backdrop-blur transition hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-30'

const FOLDER_SELECT =
  'h-9 min-w-[180px] appearance-none rounded-lg border border-white/20 bg-white/5 py-2 pl-3 pr-8 text-xs text-white outline-none transition focus:border-white/50 focus:bg-white/10 [color-scheme:dark]'

const HEADER_BUTTON =
  'inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40'

const HEADER_GHOST = `${HEADER_BUTTON} border border-white/20 bg-white/10 text-white backdrop-blur hover:bg-white/20`

const HEADER_PRIMARY = `${HEADER_BUTTON} border border-white/30 bg-white font-semibold text-zinc-950 hover:bg-zinc-200`

function getDropPosition(event) {
  const rect = event.currentTarget.getBoundingClientRect()
  return event.clientY < rect.top + rect.height / 2 ? 'before' : 'after'
}

function patchSection(list, sectionId, patch) {
  return list.map((section) => (section.id === sectionId ? { ...section, ...patch } : section))
}

function patchPage(list, pageId, patch) {
  return list.map((section) => ({
    ...section,
    pages: section.pages.map((page) => (page.id === pageId ? { ...page, ...patch } : page)),
  }))
}

export default function MenuManager() {
  const [menu, setMenu] = useState(MENU_DJ)
  // Switching menus remounts the editor so each menu starts from its own saved layout.
  return <MenuEditor key={menu} menu={menu} onMenuChange={setMenu} />
}

function MenuEditor({ menu, onMenuChange }) {
  const {
    djSections,
    influencerSections,
    creatorConfigReady,
    saveLayout,
    resetOrder,
    adminFolders,
    saveAdminLayout,
    resetAdminLayout,
    createCustomPage,
    customPages,
  } = useNavigationOrder()
  const { isFeatureEnabled } = useAppConfig()
  const isAdminMenu = menu === MENU_ADMIN
  const source = isAdminMenu ? adminFolders : menu === MENU_INFLUENCER ? influencerSections : djSections
  const serialize = (list) => (isAdminMenu ? serializeAdminLayout(list) : serializeNavigationLayout(list))
  const sourceKey = useMemo(
    () => JSON.stringify(isAdminMenu ? serializeAdminLayout(source) : serializeNavigationLayout(source)),
    [source, isAdminMenu],
  )
  const [draft, setDraft] = useState(source)
  const [baseKey, setBaseKey] = useState(sourceKey)
  const [drag, setDrag] = useState(null)
  const [dropTarget, setDropTarget] = useState(null)
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [adding, setAdding] = useState(null)
  const [newName, setNewName] = useState('')
  const [newFolderId, setNewFolderId] = useState('')

  // Pick up layout changes saved elsewhere (realtime). Unsaved local edits are kept.
  const draftKey = JSON.stringify(serialize(draft))
  if (sourceKey !== baseKey) {
    setBaseKey(sourceKey)
    if (draftKey === baseKey) setDraft(source)
  }

  const dirty = draftKey !== sourceKey
  // In creator mode the admin folder is managed by the admin workspace and is not editable here.
  const folders = isAdminMenu ? draft : draft.filter((section) => !section.adminOnly)
  const targetFolderId = folders.some((folder) => folder.id === newFolderId) ? newFolderId : folders[0]?.id ?? ''

  const endDrag = () => {
    setDrag(null)
    setDropTarget(null)
  }

  const isTarget = (type, id) => dropTarget?.type === type && dropTarget.id === id

  const dragSource = (type, id) => ({
    draggable: true,
    onDragStart: (event) => {
      event.stopPropagation()
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData('text/plain', id)
      setDrag({ type, id })
    },
    onDragEnd: endDrag,
  })

  const sectionDropProps = (section) => ({
    onDragOver: (event) => {
      if (!drag) return
      if (drag.type === 'section' && drag.id !== section.id) {
        event.preventDefault()
        setDropTarget({ type: 'section', id: section.id, position: getDropPosition(event) })
      } else if (drag.type === 'page') {
        event.preventDefault()
        setDropTarget({ type: 'body', id: section.id })
      }
    },
    onDrop: (event) => {
      if (!drag) return
      event.preventDefault()
      if (drag.type === 'section') {
        const position = getDropPosition(event)
        setDraft((list) => moveSectionTo(list, drag.id, section.id, position))
      } else {
        const sectionId = section.id
        setDraft((list) => movePageTo(list, drag.id, sectionId, null, 'after'))
      }
      endDrag()
    },
  })

  const pageDropProps = (page, sectionId) => ({
    onDragOver: (event) => {
      if (drag?.type !== 'page' || drag.id === page.id) return
      event.preventDefault()
      event.stopPropagation()
      setDropTarget({ type: 'page', id: page.id, position: getDropPosition(event) })
    },
    onDrop: (event) => {
      if (drag?.type !== 'page' || drag.id === page.id) return
      event.preventDefault()
      event.stopPropagation()
      const position = getDropPosition(event)
      setDraft((list) => movePageTo(list, drag.id, sectionId, page.id, position))
      endDrag()
    },
  })

  const commitEdit = () => {
    if (!editing) return
    const trimmed = editing.value.trim().slice(0, 60)
    const { type, id } = editing
    setDraft((list) => {
      if (type === 'section') {
        const fallback = list.find((section) => section.id === id)?.defaultLabel ?? trimmed
        return patchSection(list, id, { label: trimmed || fallback })
      }
      const fallback = list.flatMap((section) => section.pages).find((page) => page.id === id)?.defaultLabel ?? trimmed
      return patchPage(list, id, { label: trimmed || fallback })
    })
    setEditing(null)
  }

  const renderLabel = (type, item, className = '') => {
    if (editing?.type === type && editing.id === item.id) {
      return (
        <input
          autoFocus
          aria-label={`Rename ${item.label}`}
          value={editing.value}
          maxLength={60}
          onChange={(event) => setEditing({ ...editing, value: event.target.value })}
          onBlur={commitEdit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commitEdit()
          }}
          className={`${FIELD_INPUT} h-8 min-w-0 flex-1 py-1 text-xs`}
        />
      )
    }
    return <span className={`min-w-[8rem] flex-1 truncate ${className}`}>{item.label}</span>
  }

  const handleSave = async () => {
    setSaving(true)
    if (isAdminMenu) await saveAdminLayout(draft)
    else await saveLayout(menu, draft)
    setSaving(false)
  }

  const handleReset = async () => {
    setEditing(null)
    if (isAdminMenu) {
      setDraft(resolveAdminFolders(getDefaultAdminLayout(), customPages))
      await resetAdminLayout()
      return
    }
    setDraft(resolveNavigationSections(null, getMenuSectionDefinitions(menu)))
    await resetOrder(menu)
  }

  const handleAdd = async (event) => {
    event.preventDefault()
    const label = newName.trim()
    if (!label) return

    if (adding === 'folder') {
      setDraft((list) => [...list, createFolder(label)])
      setAdding(null)
      setNewName('')
      return
    }

    const folderId = targetFolderId
    if (!folderId) return
    setSaving(true)
    const page = await createCustomPage({ title: label, folderId })
    setSaving(false)
    if (!page) return
    // Add the new page to the draft too, so unsaved edits in this editor are not lost on refresh.
    setDraft((list) => {
      const id = `${CUSTOM_PAGE_PREFIX}${page.slug}`
      if (list.some((section) => section.pages.some((item) => item.id === id))) return list
      return list.map((section) =>
        section.id === folderId ? { ...section, pages: [...section.pages, customMenuPage(page)] } : section,
      )
    })
    setAdding(null)
    setNewName('')
  }

  return (
    <>
      <PageHeader
        eyebrow="Admin Studio"
        title="Menu Manager"
        description="Sidebar sections can be reordered, renamed or hidden independently for Artist / DJ, Influencer and Admin Studio."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {dirty && (
              <button type="button" onClick={() => setDraft(source)} className={HEADER_GHOST}>
                <Undo2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Discard
              </button>
            )}
            <button type="button" onClick={handleReset} disabled={!isAdminMenu && !creatorConfigReady} className={HEADER_GHOST}>
              <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Reset to default
            </button>
            <button type="button" onClick={handleSave} disabled={!dirty || saving || (!isAdminMenu && !creatorConfigReady)} className={HEADER_PRIMARY}>
              <Save className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented
          label="Menu type"
          value={menu}
          onChange={onMenuChange}
          options={[
            { value: MENU_DJ, label: 'Artist / DJ Menu' },
            { value: MENU_INFLUENCER, label: 'Influencer Menu' },
            { value: MENU_ADMIN, label: 'Admin Menu' },
          ]}
        />
        {isAdminMenu && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAdding(adding === 'folder' ? null : 'folder')
                setNewName('')
              }}
              className={HEADER_GHOST}
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Add Folder
            </button>
            <button
              type="button"
              onClick={() => {
                setAdding(adding === 'page' ? null : 'page')
                setNewName('')
              }}
              disabled={folders.length === 0}
              className={HEADER_GHOST}
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Add Page
            </button>
          </div>
        )}
      </div>

      {isAdminMenu && adding && (
        <form
          onSubmit={handleAdd}
          className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-3 backdrop-blur-xl"
        >
          <input
            autoFocus
            aria-label={adding === 'folder' ? 'Folder name' : 'Page title'}
            placeholder={adding === 'folder' ? 'Folder name' : 'Page title'}
            value={newName}
            maxLength={60}
            onChange={(event) => setNewName(event.target.value)}
            className={`${FIELD_INPUT} h-9 min-w-[200px] flex-1 py-1 text-xs`}
          />
          {adding === 'page' && (
            <select
              aria-label="Folder for new page"
              value={targetFolderId}
              onChange={(event) => setNewFolderId(event.target.value)}
              className={FOLDER_SELECT}
            >
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.label}
                </option>
              ))}
            </select>
          )}
          <button type="submit" disabled={!newName.trim() || saving} className={HEADER_PRIMARY}>
            {saving ? 'Creating...' : 'Create'}
          </button>
          <button type="button" onClick={() => setAdding(null)} className={HEADER_GHOST}>
            Cancel
          </button>
        </form>
      )}

      <p className="mb-4 text-xs text-zinc-500">
        Drag folders and pages on desktop. On touch screens use the arrows and folder menu. Hidden items disappear from the sidebar but stay reachable by URL.
      </p>

      <div className="flex flex-col gap-4">
        {folders.map((section, sectionIndex) => {
          const isSectionTarget = isTarget('section', section.id) || isTarget('body', section.id)
          return (
            <section
              key={section.id}
              {...dragSource('section', section.id)}
              {...sectionDropProps(section)}
              className={`rounded-2xl border border-white/10 bg-white/[0.04] p-3 backdrop-blur-xl transition ${
                isSectionTarget ? 'ring-1 ring-accent/60' : ''
              } ${section.hidden ? 'opacity-55' : ''}`}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-zinc-500" strokeWidth={1.75} aria-hidden="true" />
                {renderLabel('section', section, 'text-sm font-semibold text-white')}
                <span className="shrink-0 text-[10px] tracking-wide text-zinc-500 uppercase">{section.pages.length} pages</span>
                <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  className={ICON_BUTTON}
                  title="Move folder up"
                  disabled={sectionIndex === 0}
                  onClick={() => setDraft((list) => moveSectionTo(list, section.id, folders[sectionIndex - 1].id, 'before'))}
                  aria-label={`Move ${section.label} up`}
                >
                  <ChevronUp className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={ICON_BUTTON}
                  title="Move folder down"
                  disabled={sectionIndex === folders.length - 1}
                  onClick={() => setDraft((list) => moveSectionTo(list, section.id, folders[sectionIndex + 1].id, 'after'))}
                  aria-label={`Move ${section.label} down`}
                >
                  <ChevronDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={ICON_BUTTON}
                  title="Rename folder"
                  onClick={() => setEditing({ type: 'section', id: section.id, value: section.label })}
                  aria-label={`Rename ${section.label}`}
                >
                  <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={ICON_BUTTON}
                  title={section.hidden ? 'Show folder' : 'Hide folder'}
                  aria-pressed={section.hidden}
                  onClick={() => setDraft((list) => patchSection(list, section.id, { hidden: !section.hidden }))}
                  aria-label={section.hidden ? `Show ${section.label}` : `Hide ${section.label}`}
                >
                  {section.hidden ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>
                </div>
              </div>

              <ul className="mt-3 space-y-1.5 pl-2">
                {section.pages.map((page, pageIndex) => {
                  const Icon = page.icon
                  const isPageTarget = isTarget('page', page.id)
                  return (
                    <li
                      key={page.id}
                      {...dragSource('page', page.id)}
                      {...pageDropProps(page, section.id)}
                      className={`flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2 transition ${
                        isPageTarget ? 'ring-1 ring-accent/60' : ''
                      } ${page.userHidden ? 'opacity-55' : ''}`}
                    >
                      <GripVertical className="h-3.5 w-3.5 shrink-0 cursor-grab text-zinc-500" strokeWidth={1.75} aria-hidden="true" />
                      {Icon && <Icon className="h-4 w-4 shrink-0 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />}
                      {renderLabel('page', page, 'text-xs text-zinc-200')}
                      {!isFeatureEnabled(page.id) && (
                        <span className="rounded border border-amber-400/30 px-1 text-[9px] tracking-wide text-amber-300 uppercase">
                          Feature off
                        </span>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <div className="relative shrink-0">
                          <select
                            aria-label={`Folder for ${page.label}`}
                            title="Move to folder"
                            value={section.id}
                            onChange={(event) => {
                              const target = event.target.value
                              setDraft((list) => movePageTo(list, page.id, target, null, 'after'))
                            }}
                            className={FOLDER_SELECT}
                          >
                            {folders.map((folder) => (
                              <option key={folder.id} value={folder.id}>
                                {folder.label}
                              </option>
                            ))}
                          </select>
                          <ChevronDown
                            className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </div>
                        <button
                          type="button"
                          className={ICON_BUTTON}
                          title="Move up"
                          disabled={pageIndex === 0}
                          onClick={() =>
                            setDraft((list) => movePageTo(list, page.id, section.id, section.pages[pageIndex - 1].id, 'before'))
                          }
                          aria-label={`Move ${page.label} up`}
                        >
                          <ChevronUp className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className={ICON_BUTTON}
                          title="Move down"
                          disabled={pageIndex === section.pages.length - 1}
                          onClick={() =>
                            setDraft((list) => movePageTo(list, page.id, section.id, section.pages[pageIndex + 1].id, 'after'))
                          }
                          aria-label={`Move ${page.label} down`}
                        >
                          <ChevronDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className={ICON_BUTTON}
                          title="Rename page"
                          onClick={() => setEditing({ type: 'page', id: page.id, value: page.label })}
                          aria-label={`Rename ${page.label}`}
                        >
                          <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className={ICON_BUTTON}
                          title={page.userHidden ? 'Show page' : 'Hide page'}
                          aria-pressed={page.userHidden}
                          onClick={() => setDraft((list) => patchPage(list, page.id, { userHidden: !page.userHidden }))}
                          aria-label={page.userHidden ? `Show ${page.label}` : `Hide ${page.label}`}
                        >
                          {page.userHidden ? (
                            <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </li>
                  )
                })}
                {section.pages.length === 0 && (
                  <li className="rounded-xl border border-dashed border-white/10 px-3 py-3 text-center text-xs text-zinc-500">
                    Drop pages here
                  </li>
                )}
              </ul>
            </section>
          )
        })}
      </div>
    </>
  )
}
