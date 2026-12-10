import { DEFAULT_CARD_VISIBILITY, DEFAULT_LINKS } from './brandKit'
import { DEFAULT_THEME_SETTINGS } from './themeSettings'

// Maps a public.profiles row to the camelCase user shape the UI uses.
export function profileToUser(row) {
  return {
    id: row.id,
    email: row.email ?? '',
    role: row.role,
    status: row.status,
    isVerified: Boolean(row.is_verified),
    accountType: row.account_type ?? 'dj',
    createdAt: row.created_at,
    brandKit: {
      displayName: row.display_name ?? '',
      username: row.username ?? '',
      tagline: row.tagline ?? '',
      bio: row.bio ?? '',
      location: row.city ?? '',
      country: row.country ?? '',
      genres: Array.isArray(row.genres) ? row.genres : [],
      bookingEmail: row.booking_email ?? '',
      phone: row.phone ?? '',
      defaultCurrency: row.currency ?? 'ZAR',
      profilePicture: row.avatar_url ?? '',
      coverPhoto: row.cover_url ?? '',
      logo: row.logo_url ?? '',
      links: { ...DEFAULT_LINKS, ...(row.social_links ?? {}) },
    },
    themeSettings: { ...DEFAULT_THEME_SETTINGS, ...(row.theme_settings ?? {}) },
    cardVisibility: {
      ...DEFAULT_CARD_VISIBILITY,
      ...(row.card_visibility ?? {}),
      // show_rate_card is the source of truth for the Rate Card button.
      rateCardDownload: row.show_rate_card ?? DEFAULT_CARD_VISIBILITY.rateCardDownload,
    },
    showPressKitPdf: Boolean(row.show_press_kit_pdf),
    importantLinks: Array.isArray(row.important_links) ? row.important_links : null,
  }
}

// Inverse of profileToUser. Only the columns that exist on public.profiles.
export function userToProfile(user) {
  const kit = user.brandKit ?? {}
  return {
    username: kit.username || null,
    display_name: kit.displayName ?? '',
    account_type: user.accountType ?? 'dj',
    role: user.role ?? 'user',
    status: user.status ?? 'pending',
    is_verified: Boolean(user.isVerified),
    tagline: kit.tagline ?? '',
    bio: kit.bio ?? '',
    city: kit.location ?? '',
    country: kit.country ?? '',
    genres: Array.isArray(kit.genres) ? kit.genres : [],
    booking_email: kit.bookingEmail ?? '',
    phone: kit.phone ?? '',
    currency: kit.defaultCurrency ?? 'ZAR',
    avatar_url: kit.profilePicture ?? '',
    cover_url: kit.coverPhoto ?? '',
    logo_url: kit.logo ?? '',
    social_links: kit.links ?? {},
    card_visibility: user.cardVisibility ?? {},
    show_rate_card: user.cardVisibility?.rateCardDownload !== false,
    show_press_kit_pdf: Boolean(user.showPressKitPdf),
    theme_settings: user.themeSettings ?? {},
  }
}

// Returns only the columns whose value differs between two row objects.
export function changedColumns(prevRow, nextRow) {
  const changes = {}
  for (const key of Object.keys(nextRow)) {
    if (JSON.stringify(prevRow[key]) !== JSON.stringify(nextRow[key])) changes[key] = nextRow[key]
  }
  return changes
}
