import {
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  Clapperboard,
  CreditCard,
  FilePlus,
  FileText,
  Files,
  Gauge,
  Globe,
  Handshake,
  ImagePlus,
  Info,
  IdCard,
  LayoutDashboard,
  LayoutTemplate,
  Link2,
  ListTree,
  MapPin,
  MonitorPlay,
  Newspaper,
  Network,
  Package,
  Puzzle,
  PenLine,
  Palette,
  Receipt,
  ReceiptText,
  Search,
  Settings,
  Share2,
  House,
  Megaphone,
  ShieldCheck,
  SlidersHorizontal,
  Send,
  Ticket,
  UserPlus,
  Users,
  UserRound,
  UserRoundCog,
  Video,
  Zap,
} from 'lucide-react'

// Each page''s `id` maps to a dedicated component in App.jsx; pages without one render a placeholder.
// djOnly: true means only show for DJ accounts; influencerOnly: true means only show for Influencer accounts
export const SECTIONS = [
  {
    id: 'overview',
    slug: 'overview',
    label: 'Overview',
    icon: LayoutDashboard,
    pages: [
      { id: 'home', label: 'Home', icon: House, path: '/overview/home', description: 'Your week, revenue and upcoming work at a glance.' },
      { id: 'card-snapshot', label: 'My Creator Card Snapshot', icon: IdCard, path: '/overview/card-snapshot', description: 'Preview your public card and share it.', influencerOnly: true },
      { id: 'card-snapshot', label: 'My Card Snapshot', icon: IdCard, path: '/overview/card-snapshot', description: 'Preview your public card and share it.', djOnly: true },
      { id: 'quick-actions', label: 'Quick Actions & Alerts', icon: Zap, path: '/overview/quick-actions', description: 'Common shortcuts and items needing attention.' },
      { id: 'important-links', label: 'Important Links', icon: Link2, path: '/overview/important-links', description: 'Your link vault for bookings, press and payments.' },
    ],
  },
  {
    id: 'plugin-hub',
    slug: 'plugin-hub',
    label: 'Plugin Hub',
    icon: Package,
    pages: [
      { id: 'plugin-hub', label: 'Plugin Hub', icon: Package, path: '/plugins/hub', description: 'Browse, unlock and launch BYOM plugins.' },
      { id: 'ticketbro', label: 'TicketBro', icon: Ticket, path: '/ticketbro', description: 'Build events, sell tickets and manage lineups and promoters.' },
    ],
  },
  {
    id: 'brand-deals',
    slug: 'brand-deals',
    label: 'Brand Deals & Campaigns',
    icon: Handshake,
    influencerOnly: true,
    pages: [
      { id: 'active-campaigns', label: 'Active Campaigns', icon: Handshake, path: '/campaigns/active', description: 'View and manage your active brand campaigns.' },
      { id: 'deliverables', label: 'Deliverables & Deadlines', icon: CalendarCheck, path: '/campaigns/deliverables', description: 'Track content deliverables and campaign deadlines.' },
      { id: 'brand-contacts', label: 'Brand & Agency Contacts', icon: Users, path: '/campaigns/contacts', description: 'Manage brands and agencies you work with.' },
    ],
  },
  {
    id: 'booking',
    slug: 'booking-planner',
    label: 'Booking Planner',
    icon: CalendarDays,
    djOnly: true,
    pages: [
      { id: 'my-gigs', label: 'My Gigs', icon: CalendarDays, path: '/booking/my-gigs', description: 'Every gig in one timeline with status tracking.' },
      { id: 'add-gig', label: 'Add New Gig', icon: CalendarPlus, path: '/booking/add-gig', description: 'Log a new booking with date, venue and fee.', hidden: true },
      { id: 'venues-db', label: 'Venue & Promoter Database', icon: MapPin, path: '/booking/venues', description: 'Contacts for venues and promoters you work with.' },
      { id: 'gig-guide', label: 'Generate Gig Guide', icon: FileText, path: '/booking/gig-guide', description: 'Build a shareable guide for each gig.' },
    ],
  },
  {
    id: 'guestlist',
    slug: 'guestlist',
    label: 'Guestlist',
    icon: Ticket,
    djOnly: true,
    pages: [
      { id: 'guestlist-manage', label: 'Add Guestlist', icon: UserPlus, path: '/guestlist/manage', description: 'Add guests to a gig and generate branded passes.' },
      { id: 'guestlist-broadcast', label: 'Send Guestlist Broadcast', icon: Send, path: '/guestlist/broadcast', description: 'Design the guest email and send passes to your list.' },
      { id: 'guestlist-pass-style', label: 'Pass Style & Details', icon: Palette, path: '/guestlist/pass-style', description: 'Choose the pass finish and edit header and footer text.' },
    ],
  },
  {
    id: 'invoices',
    slug: 'invoices',
    label: 'Invoices',
    icon: Receipt,
    djOnly: true,
    pages: [
      { id: 'my-invoices', label: 'My Invoices', icon: Files, path: '/invoices/all', description: 'Search, sort and manage every invoice you have created.', activePaths: ['/invoices/create'] },
      { id: 'create-invoice', label: 'Create New Invoice', icon: FilePlus, path: '/invoices/create', description: 'Draft and send a new invoice.', hidden: true },
      { id: 'invoice-templates', label: 'Invoice Templates', icon: LayoutTemplate, path: '/invoices/templates', description: 'Reusable templates and contract wording.' },
      { id: 'invoice-details', label: 'Invoice Details & Assets', icon: ReceiptText, path: '/invoices/details', description: 'Track payment status and attached files.' },
    ],
  },
  {
    id: 'invoices-influencer',
    slug: 'invoices-influencer',
    label: 'Invoices & Rates',
    icon: Receipt,
    influencerOnly: true,
    pages: [
      { id: 'my-invoices', label: 'Campaign Invoices', icon: Files, path: '/invoices/all', description: 'View and manage campaign invoices.', activePaths: ['/invoices/create'] },
    ],
  },
  {
    id: 'my-rider',
    slug: 'my-rider',
    label: 'My Rider',
    icon: FileText,
    pages: [
      { id: 'build-rider', label: 'Build Rider', icon: PenLine, path: '/rider/build', description: 'Build, customise and export Hospitality and Technical riders for your gigs.' },
      { id: 'all-riders', label: 'All Riders', icon: Files, path: '/rider/all', description: 'Browse, duplicate, export and manage every rider you have saved.', activePaths: ['/rider/build'] },
    ],
  },
  {
    id: 'media',
    slug: 'media-kit',
    label: 'Media Kit & Press',
    icon: Clapperboard,
    pages: [
      { id: 'rate-card', label: 'Rate Card Builder', icon: CreditCard, path: '/media/rate-card', description: 'Create and manage your rate card.' },
      { id: 'press-kit', label: 'Profile & Press Kit', icon: Newspaper, path: '/media/press-kit', description: 'Edit your profile, public card, brand assets and EPK in one place.' },
      { id: 'upload-press', label: 'Upload Press Media', icon: ImagePlus, path: '/media/upload-press', description: 'Store photos, logos and artwork.' },
      { id: 'upload-mixes', label: 'Upload Mixes (YouTube)', icon: Video, path: '/media/upload-mixes', djOnly: true, description: 'Publish and organise your mixes.' },
    ],
  },
  {
    id: 'networking',
    slug: 'networking',
    label: 'Networking Tools',
    icon: Network,
    pages: [
      { id: 'find-venues', label: 'Find Venues', icon: Search, path: '/networking/find-venues', djOnly: true, description: 'Discover venues that match your sound.' },
      { id: 'social-tools', label: 'Social Media Tools', icon: Share2, path: '/networking/social-tools', description: 'Plan and schedule social posts.' },
      { id: 'find-brands', label: 'Find Brands', icon: Handshake, path: '/networking/find-brands', description: 'Browse brands looking for creators.' },
      { id: 'draft-pitch', label: 'Draft A Pitch', icon: PenLine, path: '/networking/draft-pitch', description: 'Write outreach emails and proposals.' },
    ],
  },
  {
    id: 'social',
    slug: 'social',
    label: 'Social Hub',
    icon: Globe,
    pages: [
      { id: 'social-hub', label: 'Social Hub', icon: Globe, path: '/social', description: 'Post and manage Instagram, TikTok, YouTube and X from BYOM.' },
    ],
  },
  {
    id: 'account',
    slug: 'account',
    label: 'Account & Settings',
    icon: UserRoundCog,
    pages: [
      { id: 'app-settings', label: 'App Customisation Settings', icon: Settings, path: '/account/settings', description: 'Personalise how B.Y.O.M looks and behaves.' },
    ],
  },
  {
    id: 'notifications',
    slug: 'notifications',
    label: 'Notifications',
    icon: Bell,
    pages: [
      { id: 'bookings', label: 'Bookings', icon: CalendarCheck, path: '/notifications/bookings', djOnly: true, description: 'Booking enquiries, confirmations and deposits.' },
      { id: 'bookings', label: 'Brand Inquiries', icon: CalendarCheck, path: '/notifications/bookings', influencerOnly: true, description: 'Brand campaign inquiries and messages.' },
      { id: 'system-updates', label: 'System Updates', icon: Info, path: '/notifications/updates', description: 'Product news and account messages.' },
    ],
  },
  {
    id: 'help',
    slug: 'help',
    label: 'Help & Guides',
    icon: BookOpen,
    pages: [
      { id: 'help-guides', label: 'Help & Guides', icon: BookOpen, path: '/help/guides', description: 'Step-by-step walkthroughs and pro tips for every feature.' },
    ],
  },
  {
    id: 'admin',
    slug: 'admin',
    label: 'Admin Studio',
    icon: ShieldCheck,
    adminOnly: true,
    pages: [
      { id: 'admin-home', label: 'Admin Home', icon: Gauge, path: '/admin/home', description: 'Platform health, activity and quick links.' },
      { id: 'command-center', label: 'Command Center', icon: LayoutDashboard, path: '/command-center', description: 'Native app system health and deployment controls.' },
      { id: 'admin-profile', label: 'Admin Profile', icon: UserRound, path: '/admin/profile', description: 'Your admin name, photo and contact details.' },
      { id: 'admin-users', label: 'User Management', icon: Users, path: '/admin/users', description: 'Approve, verify, suspend and manage accounts.' },
      { id: 'admin-create', label: 'Create User', icon: UserPlus, path: '/admin/create-user', description: 'Create an approved account with a temporary password.' },
      { id: 'admin-broadcast', label: 'Broadcast & Promo', icon: Megaphone, path: '/admin/broadcast', description: 'Send updates to all users or a chosen audience.' },
      { id: 'admin-studio', label: 'App Studio', icon: SlidersHorizontal, path: '/admin/studio', description: 'Platform copy, feature switches and curated lists.' },
      { id: 'admin-menu', label: 'Menu Manager', icon: ListTree, path: '/admin/menu', description: 'Folders, order, names and visibility of the sidebar menu.' },
      { id: 'admin-plugins', label: 'Plugins', icon: Puzzle, path: '/admin/plugins', description: 'Upload desktop plugins and enable them for every user.' },
      { id: 'admin-brands', label: 'Verified Brands', icon: Handshake, path: '/admin/verified-brands', description: 'Curate the Verified Brand & Promoter Directory.' },
      { id: 'admin-homepage', label: 'Homepage Studio', icon: MonitorPlay, path: '/admin/homepage', description: 'Design the byom.co.za landing page: hero video, gradient and promo banner.' },
    ],
  },
]

export const WORKSPACES = { PERSONAL: 'personal', ADMIN: 'admin' }

export const DEFAULT_PATH = SECTIONS[0].pages[0].path
export const ADMIN_DEFAULT_PATH = '/admin/home'

export function getVisiblePages(section, isDJ) {
  const isInfluencer = !isDJ
  return section.pages.filter(
    (page) => !page.hidden && !page.userHidden && (isDJ || !page.djOnly) && (isInfluencer || !page.influencerOnly)
  )
}

export function getVisibleSections(isDJ) {
  const isInfluencer = !isDJ
  return SECTIONS.filter(
    (section) => !section.hidden && (isDJ || !section.djOnly) && (isInfluencer || !section.influencerOnly)
  )
}

export function getSectionDefaultPath(section, isDJ) {
  return getVisiblePages(section, isDJ)[0].path
}

export function findPageForPath(pathname) {
  for (const section of SECTIONS) {
    const page = section.pages.find((item) => item.path === pathname)
    if (page) return page
  }
  return null
}

export function findPageById(pageId) {
  for (const section of SECTIONS) {
    const page = section.pages.find((item) => item.id === pageId)
    if (page) return page
  }
  return null
}

export function findSectionForPath(pathname) {
  return SECTIONS.find((section) => section.pages.some((item) => item.path === pathname)) ?? null
}

// Keeps saved IDs that still exist (in saved order, without duplicates). Missing default IDs are inserted
// right after their default predecessor, so new sections such as Guestlist sit beside Booking Planner.
function mergeIdOrder(savedIds, defaultIds) {
  const known = new Set(defaultIds)
  const seen = new Set()
  const merged = []
  for (const id of Array.isArray(savedIds) ? savedIds : []) {
    if (known.has(id) && !seen.has(id)) {
      seen.add(id)
      merged.push(id)
    }
  }
  defaultIds.forEach((id, index) => {
    if (seen.has(id)) return
    let insertAt = 0
    for (let previous = index - 1; previous >= 0; previous -= 1) {
      const position = merged.indexOf(defaultIds[previous])
      if (position !== -1) {
        insertAt = position + 1
        break
      }
    }
    merged.splice(insertAt, 0, id)
    seen.add(id)
  })
  return merged
}

export function getMenuSectionDefinitions(menuType = 'all') {
  if (menuType === 'dj') {
    return SECTIONS
      .filter((section) => !section.adminOnly && !section.influencerOnly)
      .map((section) => ({ ...section, pages: section.pages.filter((page) => !page.influencerOnly) }))
  }
  if (menuType === 'influencer') {
    const influencerOrder = ['overview', 'plugin-hub', 'brand-deals', 'invoices-influencer', 'media', 'my-rider', 'networking', 'social', 'help', 'account', 'notifications']
    const definitions = new Map(
      SECTIONS
        .filter((section) => !section.adminOnly && !section.djOnly)
        .map((section) => [section.id, { ...section, pages: section.pages.filter((page) => !page.djOnly) }]),
    )
    return influencerOrder.map((id) => definitions.get(id)).filter(Boolean)
  }
  return SECTIONS
}

export function getDefaultNavigationOrder(menuType = 'all') {
  const definitions = getMenuSectionDefinitions(menuType)
  return {
    sectionOrder: definitions.map((section) => section.id),
    itemOrders: Object.fromEntries(definitions.map((section) => [section.id, section.pages.map((page) => page.id)])),
  }
}

function cleanLabel(value, fallback) {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, 60) : fallback
}

// Resolves a saved layout against SECTIONS. Pages can move between folders, and labels and hidden flags come from meta.
// Tolerates missing or stale data: unknown IDs are dropped and new default pages are appended to their default folder.
// Layout shape: { sectionOrder, itemOrders, sectionMeta: { [id]: { label?, hidden? } }, pageMeta: { [id]: { label?, hidden? } } }
export function resolveNavigationSections(layout, definitions = SECTIONS) {
  const sectionIds = mergeIdOrder(layout?.sectionOrder, definitions.map((section) => section.id))
  const pageDefs = new Map()
  for (const section of definitions) {
    for (const page of section.pages) pageDefs.set(page.id, page)
  }

  const placed = new Map(sectionIds.map((id) => [id, []]))
  const seen = new Set()
  for (const sectionId of sectionIds) {
    const saved = Array.isArray(layout?.itemOrders?.[sectionId]) ? layout.itemOrders[sectionId] : []
    for (const pageId of saved) {
      // Rate Card moved from the influencer-only Invoices & Rates folder to shared Media & Press.
      // Relocate legacy saved placement so a hidden old folder cannot hide the feature.
      if (pageId === 'rate-card' && sectionId === 'invoices-influencer') continue
      if (!pageDefs.has(pageId) || seen.has(pageId)) continue
      seen.add(pageId)
      placed.get(sectionId).push(pageId)
    }
  }
  for (const section of definitions) {
    for (const page of section.pages) {
      if (seen.has(page.id)) continue
      seen.add(page.id)
      placed.get(section.id).push(page.id)
    }
  }

  return sectionIds.map((sectionId) => {
    const base = definitions.find((section) => section.id === sectionId)
    const sectionMeta = layout?.sectionMeta?.[sectionId] ?? {}
    return {
      ...base,
      defaultLabel: base.label,
      label: cleanLabel(sectionMeta.label, base.label),
      hidden: Boolean(sectionMeta.hidden),
      pages: placed.get(sectionId).map((pageId) => {
        const page = pageDefs.get(pageId)
        const pageMeta = layout?.pageMeta?.[pageId] ?? {}
        return {
          ...page,
          defaultLabel: page.label,
          label: cleanLabel(pageMeta.label, page.label),
          userHidden: Boolean(pageMeta.hidden),
        }
      }),
    }
  })
}

// Finds the resolved section and page for a pathname, so labels reflect the saved menu.
export function findResolvedPath(sections, pathname) {
  for (const section of sections) {
    const page = section.pages.find((item) => item.path === pathname || item.activePaths?.includes(pathname))
    if (page) return { section, page }
  }
  return { section: null, page: null }
}

// Serialises resolved sections back to the stored layout. Only differences from defaults are written to meta.
export function serializeNavigationLayout(sections) {
  const sectionMeta = {}
  const pageMeta = {}
  for (const section of sections) {
    const meta = {}
    if (section.label !== section.defaultLabel) meta.label = section.label
    if (section.hidden) meta.hidden = true
    if (Object.keys(meta).length > 0) sectionMeta[section.id] = meta

    for (const page of section.pages) {
      const pageEntry = {}
      if (page.label !== page.defaultLabel) pageEntry.label = page.label
      if (page.userHidden) pageEntry.hidden = true
      if (Object.keys(pageEntry).length > 0) pageMeta[page.id] = pageEntry
    }
  }

  return {
    sectionOrder: sections.map((section) => section.id),
    itemOrders: Object.fromEntries(sections.map((section) => [section.id, section.pages.map((page) => page.id)])),
    sectionMeta,
    pageMeta,
  }
}
