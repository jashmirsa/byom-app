// Per-user sidebar order, stored in this browser and layered over the admin's global layout.
const STORAGE_PREFIX = 'byom.userMenuOrder.v1.'

const storageKey = (userId) => `${STORAGE_PREFIX}${userId}`

export function loadUserMenuOrder(userId) {
  if (!userId) return null
  try {
    const parsed = JSON.parse(window.localStorage.getItem(storageKey(userId)) ?? 'null')
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

export function saveUserMenuOrder(userId, order) {
  if (!userId || !order) return
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(order))
  } catch {
    // Storage can be full or blocked; the order then lasts for this session only.
  }
}

export function clearUserMenuOrder(userId) {
  if (!userId) return
  try {
    window.localStorage.removeItem(storageKey(userId))
  } catch {
    // Nothing to clear when storage is blocked.
  }
}

// Keeps saved IDs that still exist, in saved order, then appends any new IDs at the end.
function mergeOrder(savedIds, currentIds) {
  const current = new Set(currentIds)
  const seen = new Set()
  const merged = []
  for (const id of Array.isArray(savedIds) ? savedIds : []) {
    if (current.has(id) && !seen.has(id)) {
      seen.add(id)
      merged.push(id)
    }
  }
  for (const id of currentIds) {
    if (!seen.has(id)) merged.push(id)
  }
  return merged
}

// Applies a user's saved folder and page order to the sidebar sections. Without a saved order, sections are returned unchanged.
export function applyUserMenuOrder(sections, order) {
  if (!order) return sections
  const sectionById = new Map(sections.map((section) => [section.id, section]))
  return mergeOrder(order.sectionOrder, sections.map((section) => section.id)).map((sectionId) => {
    const section = sectionById.get(sectionId)
    const pageById = new Map(section.pages.map((page) => [page.id, page]))
    const pageIds = mergeOrder(order.itemOrders?.[sectionId], section.pages.map((page) => page.id))
    return { ...section, pages: pageIds.map((pageId) => pageById.get(pageId)) }
  })
}

export function buildUserMenuOrder(sections) {
  return {
    sectionOrder: sections.map((section) => section.id),
    itemOrders: Object.fromEntries(sections.map((section) => [section.id, section.pages.map((page) => page.id)])),
  }
}

// Returns a new array with the item moved from one index to another. Out-of-range moves return the input unchanged.
export function moveItem(items, from, to) {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items
  const next = [...items]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}
