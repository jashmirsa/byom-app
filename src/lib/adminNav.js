import { CreditCard, Globe, LayoutTemplate } from 'lucide-react'
import { SECTIONS } from '../data/navigation'

export const ADMIN_LAYOUT_KEY = 'admin_nav_config'
export const CUSTOM_PAGE_PREFIX = 'custom:'
export const CUSTOM_PAGE_BASE_PATH = '/custom/'

const DEFAULT_FOLDERS = [
  { id: 'admin-overview', label: 'Overview', hidden: false, pageIds: ['admin-home', 'command-center', 'admin-profile'] },
  { id: 'admin-people', label: 'User Management', hidden: false, pageIds: ['admin-users', 'admin-create'] },
  { id: 'admin-content', label: 'Content & Brand', hidden: false, pageIds: ['admin-studio', 'admin-brands', 'admin-broadcast', 'admin-homepage'] },
  { id: 'admin-tools', label: 'Tools', hidden: false, pageIds: ['admin-menu', 'admin-plugins', 'admin-rate-card', 'admin-social'] },
]

const BLOCK_TYPES = ['heading', 'card', 'metric', 'link']

function staticAdminPages() {
  const pages = SECTIONS.find((section) => section.adminOnly)?.pages ?? []
  return [
    ...pages,
    { id: 'admin-rate-card', label: 'Rate Cards', icon: CreditCard, path: '/media/rate-card', description: 'Open the rate card builder.' },
    { id: 'admin-social', label: 'Social Hub', icon: Globe, path: '/social', description: 'Post and manage social platforms from BYOM.' },
  ]
}

function cleanLabel(value, fallback) {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, 60) : fallback
}

function newId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function getDefaultAdminLayout() {
  return { folders: DEFAULT_FOLDERS.map((folder) => ({ ...folder, pageIds: [...folder.pageIds] })), pageMeta: {} }
}

// Menu entry for a custom_pages row. Meta carries the optional label and hidden overrides.
export function customMenuPage(custom, meta = {}) {
  return {
    id: `${CUSTOM_PAGE_PREFIX}${custom.slug}`,
    label: cleanLabel(meta.label, custom.title),
    defaultLabel: custom.title,
    description: 'Custom page',
    icon: LayoutTemplate,
    path: `${CUSTOM_PAGE_BASE_PATH}${custom.slug}`,
    userHidden: Boolean(meta.hidden),
    custom: true,
  }
}

export function createFolder(label) {
  return { id: newId('admin-folder'), label: cleanLabel(label, 'New folder'), defaultLabel: cleanLabel(label, 'New folder'), hidden: false, pages: [] }
}

// Resolves the saved admin layout plus custom pages into folders with pages, in the shape the editors expect.
// Unknown IDs are dropped. Pages missing from the layout go to their default folder, or the first folder.
export function resolveAdminFolders(layout, customPages = []) {
  const defaults = new Map(DEFAULT_FOLDERS.map((folder) => [folder.id, folder.label]))
  const savedFolders = Array.isArray(layout?.folders) && layout.folders.length > 0 ? layout.folders : DEFAULT_FOLDERS
  const pageMeta = layout?.pageMeta ?? {}

  const folders = []
  const folderIds = new Set()
  for (const saved of savedFolders) {
    if (typeof saved?.id !== 'string' || folderIds.has(saved.id)) continue
    folderIds.add(saved.id)
    const fallback = defaults.get(saved.id) ?? 'Folder'
    folders.push({
      id: saved.id,
      label: cleanLabel(saved.label, fallback),
      defaultLabel: defaults.get(saved.id) ?? cleanLabel(saved.label, fallback),
      hidden: Boolean(saved.hidden),
      pages: [],
    })
  }

  const staticPages = new Map(staticAdminPages().map((page) => [page.id, page]))
  const customByPageId = new Map(customPages.map((page) => [`${CUSTOM_PAGE_PREFIX}${page.slug}`, page]))
  const placed = new Set()

  const toPage = (pageId) => {
    if (staticPages.has(pageId)) {
      const page = staticPages.get(pageId)
      const meta = pageMeta[pageId] ?? {}
      return { ...page, label: cleanLabel(meta.label, page.label), defaultLabel: page.label, userHidden: Boolean(meta.hidden), custom: false }
    }
    const custom = customByPageId.get(pageId)
    if (!custom) return null
    return customMenuPage(custom, pageMeta[pageId] ?? {})
  }

  for (const saved of savedFolders) {
    const target = folders.find((folder) => folder.id === saved?.id)
    if (!target || !Array.isArray(saved.pageIds)) continue
    for (const pageId of saved.pageIds) {
      if (placed.has(pageId)) continue
      const page = toPage(pageId)
      if (!page) continue
      placed.add(pageId)
      target.pages.push(page)
    }
  }

  const defaultFolderByPageId = new Map(DEFAULT_FOLDERS.flatMap((folder) => folder.pageIds.map((pageId) => [pageId, folder.id])))
  const fallbackFolder = folders[0]
  for (const page of staticAdminPages()) {
    if (placed.has(page.id) || !fallbackFolder) continue
    placed.add(page.id)
    const target = folders.find((folder) => folder.id === defaultFolderByPageId.get(page.id)) ?? fallbackFolder
    target.pages.push(toPage(page.id))
  }
  for (const custom of customPages) {
    const pageId = `${CUSTOM_PAGE_PREFIX}${custom.slug}`
    if (placed.has(pageId)) continue
    const target = folders.find((folder) => folder.id === custom.sectionId) ?? fallbackFolder
    if (!target) continue
    placed.add(pageId)
    target.pages.push(toPage(pageId))
  }

  return folders
}

// Stored shape: folders in order with their page IDs, plus label and hidden overrides per page.
export function serializeAdminLayout(folders) {
  const pageMeta = {}
  for (const folder of folders) {
    for (const page of folder.pages) {
      const meta = {}
      if (page.label !== page.defaultLabel) meta.label = page.label
      if (page.userHidden) meta.hidden = true
      if (Object.keys(meta).length > 0) pageMeta[page.id] = meta
    }
  }
  return {
    folders: folders.map((folder) => ({
      id: folder.id,
      label: folder.label,
      hidden: Boolean(folder.hidden),
      pageIds: folder.pages.map((page) => page.id),
    })),
    pageMeta,
  }
}

// Moves a folder before or after another folder.
export function moveSectionTo(list, fromId, toId, position) {
  if (fromId === toId) return list
  const from = list.findIndex((section) => section.id === fromId)
  if (from === -1) return list
  const next = [...list]
  const [item] = next.splice(from, 1)
  const to = next.findIndex((section) => section.id === toId)
  if (to === -1) return list
  next.splice(position === 'before' ? to : to + 1, 0, item)
  return next
}

// Moves a page into a folder, before or after a sibling page (or to the end when no sibling is given).
export function movePageTo(list, pageId, targetSectionId, targetPageId, position) {
  if (pageId === targetPageId) return list
  let moved = null
  const stripped = list.map((section) => {
    const found = section.pages.find((page) => page.id === pageId)
    if (!found) return section
    moved = found
    return { ...section, pages: section.pages.filter((page) => page.id !== pageId) }
  })
  if (!moved) return list

  return stripped.map((section) => {
    if (section.id !== targetSectionId) return section
    const pages = [...section.pages]
    const at = targetPageId ? pages.findIndex((page) => page.id === targetPageId) : -1
    const insertAt = at === -1 ? pages.length : position === 'before' ? at : at + 1
    pages.splice(insertAt, 0, moved)
    return { ...section, pages }
  })
}

export function slugifyTitle(title) {
  const base = String(title)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '')
  return base || 'page'
}

export function uniqueSlug(base, takenSlugs) {
  if (!takenSlugs.has(base)) return base
  let suffix = 2
  while (takenSlugs.has(`${base}-${suffix}`)) suffix += 1
  return `${base}-${suffix}`
}

export function createBlock(type) {
  const id = newId('block')
  if (type === 'heading') return { id, type, text: 'New heading' }
  if (type === 'card') return { id, type, title: 'Card title', body: 'Write a short note here.' }
  if (type === 'metric') return { id, type, label: 'Metric', value: '0' }
  if (type === 'link') return { id, type, label: 'Open link', url: 'https://' }
  return { id, type: 'card', title: 'Card title', body: '' }
}

export function starterBlocks() {
  return [createBlock('heading'), createBlock('card'), createBlock('metric')]
}

export { BLOCK_TYPES }
