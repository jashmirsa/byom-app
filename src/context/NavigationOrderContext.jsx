import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  findResolvedPath,
  getDefaultNavigationOrder,
  getMenuSectionDefinitions,
  resolveNavigationSections,
  serializeNavigationLayout,
} from '../data/navigation'
import {
  ADMIN_LAYOUT_KEY,
  getDefaultAdminLayout,
  resolveAdminFolders,
  serializeAdminLayout,
  slugifyTitle,
  starterBlocks,
  uniqueSlug,
} from '../lib/adminNav'
import { LAYOUT_KEY } from '../lib/appConfig'
import { supabase } from '../lib/supabase'
import { logError } from '../lib/sync'
import { useAppConfig } from './AppConfigContext'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'

const SETTING_KEY = LAYOUT_KEY
const NavigationOrderContext = createContext(null)

function splitCreatorMenuConfig(value) {
  if (!value || typeof value !== 'object') return { dj: null, influencer: null }
  if (value.dj || value.influencer) return { dj: value.dj ?? null, influencer: value.influencer ?? null }
  if (value.creator && typeof value.creator === 'object') return { dj: value.creator, influencer: null }
  // Before the role split, sidebar_nav_order stored one unwrapped creator layout.
  if (Array.isArray(value.sectionOrder) || value.itemOrders) return { dj: value, influencer: null }
  return { dj: null, influencer: null }
}

function mergeCreatorMenuConfig(value, menuType, layout) {
  return { ...splitCreatorMenuConfig(value), [menuType]: layout }
}

function mapCustomPage(row) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    sectionId: row.section_id,
    blocks: Array.isArray(row.blocks) ? row.blocks : [],
  }
}

// Global sidebar layout (folders, order, names, visibility). Stored in app_settings under sidebar_nav_order.
export function NavigationOrderProvider({ children }) {
  const { currentUser } = useAuth()
  const { notify } = useToast()
  const { isFeatureEnabled } = useAppConfig()
  const userId = currentUser?.id ?? null
  const [savedCreatorConfig, setSavedCreatorConfig] = useState(null)
  const [creatorConfigReady, setCreatorConfigReady] = useState(false)

  useEffect(() => {
    setCreatorConfigReady(false)
    if (!userId) return undefined
    let cancelled = false

    supabase
      .from('app_settings')
      .select('value')
      .eq('key', SETTING_KEY)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          logError('load menu order', error)
          return
        }
        setSavedCreatorConfig(data?.value ?? null)
        setCreatorConfigReady(true)
      })

    return () => {
      cancelled = true
    }
  }, [userId])

  useEffect(() => {
    if (!userId) return undefined

    const channel = supabase
      .channel(`app_settings:${SETTING_KEY}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'app_settings', filter: `key=eq.${SETTING_KEY}` },
        (payload) => {
          setSavedCreatorConfig(payload.eventType === 'DELETE' ? null : (payload.new?.value ?? null))
        },
      )
      .subscribe((status, error) => {
        if (status === 'CHANNEL_ERROR') logError('menu order realtime', error)
      })

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId])

  const creatorLayouts = useMemo(() => splitCreatorMenuConfig(savedCreatorConfig), [savedCreatorConfig])
  const djDefinitions = useMemo(() => getMenuSectionDefinitions('dj'), [])
  const influencerDefinitions = useMemo(() => getMenuSectionDefinitions('influencer'), [])
  const djSections = useMemo(() => resolveNavigationSections(creatorLayouts.dj, djDefinitions), [creatorLayouts.dj, djDefinitions])
  const influencerSections = useMemo(
    () => resolveNavigationSections(creatorLayouts.influencer, influencerDefinitions),
    [creatorLayouts.influencer, influencerDefinitions],
  )
  const activeMenu = currentUser?.accountType === 'influencer' ? 'influencer' : 'dj'
  const sections = activeMenu === 'dj' ? djSections : influencerSections

  // Sidebar view: hidden folders and pages removed, and pages behind a disabled feature switch removed.
  const sidebarSections = useMemo(
    () =>
      sections
        .filter((section) => !section.hidden)
        .map((section) => ({
          ...section,
          pages: section.pages.filter((page) => !page.userHidden && isFeatureEnabled(page.id)),
        }))
        .filter((section) => section.pages.length > 0),
    [sections, isFeatureEnabled],
  )

  const resolvePath = useCallback((pathname) => findResolvedPath(sections, pathname), [sections])

  // Writes a full layout (sections in order, pages with folder, label and hidden meta).
  const saveLayout = useCallback(
    async (menuType, resolvedSections, successMessage = 'Menu updated for this account type') => {
      if (!creatorConfigReady) {
        notify('Menu settings are still loading. Try again in a moment.', 'error')
        return false
      }
      const previous = savedCreatorConfig
      const layout = serializeNavigationLayout(resolvedSections)
      const next = mergeCreatorMenuConfig(previous, menuType, layout)
      setSavedCreatorConfig(next)

      const { error } = await supabase.from('app_settings').upsert(
        { key: SETTING_KEY, value: next, updated_at: new Date().toISOString(), updated_by: userId },
        { onConflict: 'key' },
      )

      if (error) {
        logError('save menu layout', error)
        setSavedCreatorConfig(previous)
        notify('Could not update the menu', 'error')
        return false
      }

      notify(successMessage)
      return true
    },
    [creatorConfigReady, notify, savedCreatorConfig, userId],
  )

  const resetOrder = useCallback(async (menuType = activeMenu) => {
    if (!creatorConfigReady) {
      notify('Menu settings are still loading. Try again in a moment.', 'error')
      return false
    }
    const previous = savedCreatorConfig
    const next = mergeCreatorMenuConfig(previous, menuType, getDefaultNavigationOrder(menuType))
    setSavedCreatorConfig(next)

    const { error } = await supabase.from('app_settings').upsert(
      { key: SETTING_KEY, value: next, updated_at: new Date().toISOString(), updated_by: userId },
      { onConflict: 'key' },
    )

    if (error) {
      logError('reset menu layout', error)
      setSavedCreatorConfig(previous)
      notify('Could not reset the menu', 'error')
      return false
    }

    notify(`Default ${menuType === 'dj' ? 'Artist / DJ' : 'Influencer'} menu restored`)
    return true
  }, [activeMenu, creatorConfigReady, notify, savedCreatorConfig, userId])

  // Admin menu (folders, page names, visibility) is stored in app_settings under admin_nav_config.
  // Custom pages are rows in custom_pages; their sidebar placement follows section_id unless the layout says otherwise.
  const [savedAdminLayout, setSavedAdminLayout] = useState(null)
  const [customPages, setCustomPages] = useState([])
  const [customPagesReady, setCustomPagesReady] = useState(false)

  useEffect(() => {
    if (!userId) return undefined
    let cancelled = false

    Promise.all([
      supabase.from('app_settings').select('value').eq('key', ADMIN_LAYOUT_KEY).maybeSingle(),
      supabase.from('custom_pages').select('*').order('created_at', { ascending: true }),
    ]).then(([layoutResult, pagesResult]) => {
      if (cancelled) return
      if (layoutResult.error) logError('load admin menu', layoutResult.error)
      else setSavedAdminLayout(layoutResult.data?.value ?? null)
      if (pagesResult.error) logError('load custom pages', pagesResult.error)
      else setCustomPages((pagesResult.data ?? []).map(mapCustomPage))
      setCustomPagesReady(true)
    })

    const channel = supabase
      .channel(`app_settings:${ADMIN_LAYOUT_KEY}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'app_settings', filter: `key=eq.${ADMIN_LAYOUT_KEY}` },
        (payload) => {
          setSavedAdminLayout(payload.eventType === 'DELETE' ? null : (payload.new?.value ?? null))
        },
      )
      .subscribe((status, error) => {
        if (status === 'CHANNEL_ERROR') logError('admin menu realtime', error)
      })

    return () => {
      cancelled = true
      supabase.removeChannel(channel)
    }
  }, [userId])

  const adminFolders = useMemo(() => resolveAdminFolders(savedAdminLayout, customPages), [savedAdminLayout, customPages])

  // Sidebar view: hidden folders and pages removed; empty folders are not shown.
  const adminSidebarFolders = useMemo(
    () =>
      adminFolders
        .filter((folder) => !folder.hidden)
        .map((folder) => ({ ...folder, pages: folder.pages.filter((page) => !page.userHidden) }))
        .filter((folder) => folder.pages.length > 0),
    [adminFolders],
  )

  const saveAdminLayout = useCallback(
    async (folders, successMessage = 'Admin menu updated') => {
      const previous = savedAdminLayout
      const layout = serializeAdminLayout(folders)
      setSavedAdminLayout(layout)

      const { error } = await supabase.from('app_settings').upsert(
        { key: ADMIN_LAYOUT_KEY, value: layout, updated_at: new Date().toISOString(), updated_by: userId },
        { onConflict: 'key' },
      )

      if (error) {
        logError('save admin menu', error)
        setSavedAdminLayout(previous)
        notify('Could not update the admin menu', 'error')
        return false
      }

      notify(successMessage)
      return true
    },
    [notify, savedAdminLayout, userId],
  )

  const resetAdminLayout = useCallback(async () => {
    const previous = savedAdminLayout
    const layout = getDefaultAdminLayout()
    setSavedAdminLayout(layout)

    const { error } = await supabase.from('app_settings').upsert(
      { key: ADMIN_LAYOUT_KEY, value: layout, updated_at: new Date().toISOString(), updated_by: userId },
      { onConflict: 'key' },
    )

    if (error) {
      logError('reset admin menu', error)
      setSavedAdminLayout(previous)
      notify('Could not reset the admin menu', 'error')
      return false
    }

    notify('Default admin menu restored')
    return true
  }, [notify, savedAdminLayout, userId])

  // Inserts a custom_pages row placed in the given admin folder. Returns the new page or null.
  const createCustomPage = useCallback(
    async ({ title, folderId }) => {
      const cleanTitle = title.trim().slice(0, 60)
      if (!cleanTitle) return null
      const taken = new Set(customPages.map((page) => page.slug))
      const slug = uniqueSlug(slugifyTitle(cleanTitle), taken)

      const { data, error } = await supabase
        .from('custom_pages')
        .insert({
          slug,
          title: cleanTitle,
          section_id: folderId,
          role_scope: 'admin',
          blocks: starterBlocks(),
          created_by: userId,
        })
        .select('*')
        .single()

      if (error) {
        logError('create custom page', error)
        notify('Could not create the page', 'error')
        return null
      }

      const page = mapCustomPage(data)
      setCustomPages((list) => [...list, page])
      notify(`Page "${cleanTitle}" created`)
      return page
    },
    [customPages, notify, userId],
  )

  const saveCustomPage = useCallback(
    async (slug, { title, blocks }) => {
      const { error } = await supabase
        .from('custom_pages')
        .update({ title, blocks, updated_at: new Date().toISOString() })
        .eq('slug', slug)

      if (error) {
        logError('save custom page', error)
        notify('Could not save the page', 'error')
        return false
      }

      setCustomPages((list) => list.map((page) => (page.slug === slug ? { ...page, title, blocks } : page)))
      notify('Page saved')
      return true
    },
    [notify],
  )

  const value = useMemo(
    () => ({
      sections,
      djSections,
      influencerSections,
      activeMenu,
      creatorConfigReady,
      sidebarSections,
      resolvePath,
      saveLayout,
      resetOrder,
      adminFolders,
      adminSidebarFolders,
      customPages,
      customPagesReady,
      saveAdminLayout,
      resetAdminLayout,
      createCustomPage,
      saveCustomPage,
    }),
    [
      sections,
      djSections,
      influencerSections,
      activeMenu,
      creatorConfigReady,
      sidebarSections,
      resolvePath,
      saveLayout,
      resetOrder,
      adminFolders,
      adminSidebarFolders,
      customPages,
      customPagesReady,
      saveAdminLayout,
      resetAdminLayout,
      createCustomPage,
      saveCustomPage,
    ],
  )

  return <NavigationOrderContext.Provider value={value}>{children}</NavigationOrderContext.Provider>
}

export function useNavigationOrder() {
  const context = useContext(NavigationOrderContext)
  if (!context) {
    throw new Error('useNavigationOrder must be used inside NavigationOrderProvider')
  }
  return context
}
