import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { uploadMediaFile, uploadRawFile } from '../lib/storage'
import {
  BRANDING_KEY,
  DEFAULT_LOGO_SRC,
  FEATURES_KEY,
  FEATURE_TOGGLES,
  HERO_PROMO_COPY_FIELDS,
  HERO_PROMO_KEY,
  HERO_FLOATING_CARD_KEY,
  GUESTLIST_PASS_KEY,
  SPLASH_BUCKET,
  SPLASH_FILE_TYPES,
  SPLASH_MAX_BYTES,
  formatDocumentTitle,
  hexToRgbTriplet,
  isPageEnabled,
  normalizeBranding,
  normalizeFeatures,
  normalizeHeroFloatingCard,
  normalizeHeroPromo,
  normalizeLogoScale,
  normalizePassDefaults,
  writeCachedSplash,
} from '../lib/appConfig'
import { logError } from '../lib/sync'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'

const LOGO_BUCKET = 'brand-assets'
const LOGO_PATH = 'app-logo/logo.png'
const SPLASH_PATH_PREFIX = 'intro/intro'
const FAVICON_PATH_PREFIX = 'app-favicon/favicon'
const FAVICON_MAX_BYTES = 512 * 1024
const FAVICON_TYPES = {
  'image/png': 'png',
  'image/svg+xml': 'svg',
  'image/webp': 'webp',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
}
const AppConfigContext = createContext(null)

function ensureHeadLink(rel) {
  let link = document.querySelector(`link[rel="${rel}"]`)
  if (!link) {
    link = document.createElement('link')
    link.rel = rel
    document.head.appendChild(link)
  }
  return link
}

// Global branding (logo, accent colour) and module feature switches, shared by all users.
export function AppConfigProvider({ children }) {
  const { currentUser } = useAuth()
  const { notify } = useToast()
  const userId = currentUser?.id ?? null
  const [branding, setBranding] = useState(() => normalizeBranding(null))
  const [features, setFeatures] = useState(() => normalizeFeatures(null))
  const [heroPromo, setHeroPromo] = useState(() => normalizeHeroPromo(null))
  const [showHeroFloatingCard, setShowHeroFloatingCard] = useState(() => normalizeHeroFloatingCard(null))
  const [guestlistPassDefaults, setGuestlistPassDefaults] = useState(() => normalizePassDefaults(null))
  const [configReady, setConfigReady] = useState(false)

  const loadConfig = useCallback(async () => {
    const { data, error } = await supabase
      .from('app_settings')
      .select('key, value')
      .in('key', [BRANDING_KEY, FEATURES_KEY, HERO_PROMO_KEY, HERO_FLOATING_CARD_KEY, GUESTLIST_PASS_KEY])
    if (error) {
      logError('load app config', error)
      return
    }
    for (const row of data ?? []) {
      if (row.key === BRANDING_KEY) setBranding(normalizeBranding(row.value))
      if (row.key === FEATURES_KEY) setFeatures(normalizeFeatures(row.value))
      if (row.key === HERO_PROMO_KEY) setHeroPromo(normalizeHeroPromo(row.value))
      if (row.key === HERO_FLOATING_CARD_KEY) setShowHeroFloatingCard(normalizeHeroFloatingCard(row.value))
      if (row.key === GUESTLIST_PASS_KEY) setGuestlistPassDefaults(normalizePassDefaults(row.value))
    }
    setConfigReady(true)
  }, [])

  useEffect(() => {
    loadConfig()
  }, [loadConfig])

  // Only written after a successful load, so a failed fetch cannot clear the cached intro.
  useEffect(() => {
    if (configReady) writeCachedSplash(branding)
  }, [configReady, branding])

  useEffect(() => {
    const channel = supabase
      .channel('app_settings:app_config')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'app_settings' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          loadConfig()
          return
        }
        if (payload.new?.key === BRANDING_KEY) setBranding(normalizeBranding(payload.new.value))
        if (payload.new?.key === FEATURES_KEY) setFeatures(normalizeFeatures(payload.new.value))
        if (payload.new?.key === HERO_PROMO_KEY) setHeroPromo(normalizeHeroPromo(payload.new.value))
        if (payload.new?.key === HERO_FLOATING_CARD_KEY) setShowHeroFloatingCard(normalizeHeroFloatingCard(payload.new.value))
        if (payload.new?.key === GUESTLIST_PASS_KEY) setGuestlistPassDefaults(normalizePassDefaults(payload.new.value))
      })
      .subscribe((status, error) => {
        if (status === 'CHANNEL_ERROR') logError('app config realtime', error)
      })

    return () => {
      supabase.removeChannel(channel)
    }
  }, [loadConfig])

  // Drives every `text-accent`, `bg-accent` and `--byom-accent` usage in the app.
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--byom-accent', branding.accentColor)
    root.style.setProperty('--byom-accent-rgb', hexToRgbTriplet(branding.accentColor))
  }, [branding.accentColor])

  // Browser tab icon and iOS home-screen icon. Favicon upload wins, then the logo, then the bundled default.
  useEffect(() => {
    const href = branding.faviconUrl || branding.logoUrl || '/favicon.svg'
    ensureHeadLink('icon').href = href
    ensureHeadLink('apple-touch-icon').href = href
  }, [branding.faviconUrl, branding.logoUrl])

  useEffect(() => {
    document.title = formatDocumentTitle(branding.siteName, branding.siteTagline)
  }, [branding.siteName, branding.siteTagline])

  const persist = useCallback(
    async (key, value) => {
      const { error } = await supabase.from('app_settings').upsert(
        { key, value, updated_at: new Date().toISOString(), updated_by: userId },
        { onConflict: 'key' },
      )
      if (error) {
        logError(`save ${key}`, error)
        notify('Could not save changes', 'error')
        return false
      }
      return true
    },
    [notify, userId],
  )

  const saveBranding = useCallback(
    async (patch, successMessage = 'Branding saved') => {
      const previous = branding
      const next = normalizeBranding({ ...previous, ...patch })
      setBranding(next)
      const ok = await persist(BRANDING_KEY, next)
      if (!ok) {
        setBranding(previous)
        return false
      }
      notify(successMessage)
      return true
    },
    [branding, notify, persist],
  )

  // Accepts a File or a data URL. The uploaded logo is stored in the brand-assets bucket.
  const saveLogo = useCallback(
    async (source) => {
      try {
        const url = await uploadMediaFile(source, LOGO_PATH, { maxDimension: 512, bucket: LOGO_BUCKET })
        return saveBranding({ logoUrl: url }, 'Logo updated for all users')
      } catch (error) {
        logError('upload app logo', error)
        notify('Logo upload failed', 'error')
        return false
      }
    },
    [notify, saveBranding],
  )

  const resetLogo = useCallback(() => saveBranding({ logoUrl: '' }, 'Default logo restored'), [saveBranding])

  // Uploads a browser tab icon (PNG, SVG, WebP or ICO) to brand-assets, then points app_branding at it.
  const saveFavicon = useCallback(
    async (file) => {
      const extension = FAVICON_TYPES[file.type]
      if (!extension) {
        notify('Use a PNG, SVG, WebP or ICO file for the tab icon', 'error')
        return false
      }
      if (file.size > FAVICON_MAX_BYTES) {
        notify('Tab icon must be 512 KB or smaller', 'error')
        return false
      }
      try {
        const url = await uploadRawFile(file, `${FAVICON_PATH_PREFIX}.${extension}`, {
          bucket: LOGO_BUCKET,
          contentType: file.type,
        })
        return saveBranding({ faviconUrl: url }, 'Tab icon updated for all users')
      } catch (error) {
        logError('upload favicon', error)
        notify('Tab icon upload failed', 'error')
        return false
      }
    },
    [notify, saveBranding],
  )

  const resetFavicon = useCallback(() => saveBranding({ faviconUrl: '' }, 'Tab icon reset to the logo'), [saveBranding])

  const saveAccent = useCallback((accentColor) => saveBranding({ accentColor }, 'Accent colour updated'), [saveBranding])

  const saveLogoScale = useCallback(
    (logoScale) => saveBranding({ logoScale: normalizeLogoScale(logoScale) }, 'Logo size updated'),
    [saveBranding],
  )

  const saveSiteIdentity = useCallback(
    ({ siteName, siteTagline }) => saveBranding({ siteName, siteTagline }, 'Site name and tagline saved'),
    [saveBranding],
  )

  const saveHideTopGlassBar = useCallback(
    (hideTopGlassBar) => saveBranding({ hideTopGlassBar: hideTopGlassBar === true }, hideTopGlassBar ? 'Top glass bar hidden on all pages' : 'Top glass bar shown on all pages'),
    [saveBranding],
  )

  const saveShowHeroFloatingCard = useCallback(
    async (enabled) => {
      const previous = showHeroFloatingCard
      const next = enabled === true
      setShowHeroFloatingCard(next)
      const ok = await persist(HERO_FLOATING_CARD_KEY, next)
      if (!ok) {
        setShowHeroFloatingCard(previous)
        return false
      }
      notify(next ? 'Hero floating card shown on landing page' : 'Hero floating card hidden on landing page')
      return true
    },
    [persist, showHeroFloatingCard, notify],
  )

  const saveGuestlistPassDefaults = useCallback(
    async (input) => {
      const previous = guestlistPassDefaults
      const next = normalizePassDefaults(input)
      setGuestlistPassDefaults(next)
      const ok = await persist(GUESTLIST_PASS_KEY, next)
      if (!ok) {
        setGuestlistPassDefaults(previous)
        return false
      }
      notify('Guestlist pass defaults saved')
      return true
    },
    [guestlistPassDefaults, notify, persist],
  )

  // Uploads the intro file to the splash-media bucket, then points app_branding at it.
  const saveSplashMedia = useCallback(
    async (file) => {
      const fileType = SPLASH_FILE_TYPES[file.type]
      if (!fileType) {
        notify('Use an MP4, WebM, GIF or animated WebP file', 'error')
        return false
      }
      if (file.size > SPLASH_MAX_BYTES) {
        notify('Intro file must be 25 MB or smaller', 'error')
        return false
      }
      try {
        const url = await uploadRawFile(file, `${SPLASH_PATH_PREFIX}.${fileType.extension}`, {
          bucket: SPLASH_BUCKET,
          contentType: file.type,
        })
        return saveBranding({ splashMediaUrl: url, splashMediaType: fileType.mediaType }, 'Site intro uploaded for all users')
      } catch (error) {
        logError('upload site intro', error)
        notify('Intro upload failed', 'error')
        return false
      }
    },
    [notify, saveBranding],
  )

  // Removes uploaded intro files (best effort). The app then loads without an intro.
  const resetSplashMedia = useCallback(async () => {
    const paths = Object.values(SPLASH_FILE_TYPES).map(({ extension }) => `${SPLASH_PATH_PREFIX}.${extension}`)
    const { error } = await supabase.storage.from(SPLASH_BUCKET).remove(paths)
    if (error) logError('remove site intro files', error)
    return saveBranding({ splashMediaUrl: '', splashMediaType: 'default' }, 'Intro removed')
  }, [saveBranding])

  const saveSplashSettings = useCallback(
    (patch) => saveBranding(patch, 'Intro settings saved'),
    [saveBranding],
  )

  const saveHeroPromo = useCallback(
    async (input) => {
      const previous = heroPromo
      const normalized = normalizeHeroPromo(input)
      const copyChanged = HERO_PROMO_COPY_FIELDS.some((field) => normalized[field] !== previous[field])
      const id = copyChanged || !previous.id ? `promo-${Date.now().toString(36)}` : previous.id
      const next = { ...normalized, id }
      setHeroPromo(next)
      const ok = await persist(HERO_PROMO_KEY, next)
      if (!ok) {
        setHeroPromo(previous)
        return false
      }
      notify('Homepage spotlight saved')
      return true
    },
    [heroPromo, notify, persist],
  )

  const setFeatureEnabled = useCallback(
    async (key, enabled) => {
      const previous = features
      const next = { ...previous, [key]: enabled }
      setFeatures(next)
      const ok = await persist(FEATURES_KEY, next)
      if (!ok) {
        setFeatures(previous)
        return false
      }
      const label = FEATURE_TOGGLES.find((toggle) => toggle.key === key)?.label ?? 'Module'
      notify(`${label} ${enabled ? 'enabled' : 'disabled'}`)
      return true
    },
    [features, notify, persist],
  )

  const isFeatureEnabled = useCallback((pageId) => isPageEnabled(pageId, features), [features])

  const value = useMemo(
    () => ({
      logoUrl: branding.logoUrl,
      logoSrc: branding.logoUrl || DEFAULT_LOGO_SRC,
      logoScale: branding.logoScale,
      faviconUrl: branding.faviconUrl,
      saveFavicon,
      resetFavicon,
      siteName: branding.siteName,
      siteTagline: branding.siteTagline,
      accentColor: branding.accentColor,
      configReady,
      features,
      isFeatureEnabled,
      saveLogo,
      resetLogo,
      saveAccent,
      saveLogoScale,
      saveSiteIdentity,
      hideTopGlassBar: branding.hideTopGlassBar,
      saveHideTopGlassBar,
      showHeroFloatingCard,
      saveShowHeroFloatingCard,
      setFeatureEnabled,
      splash: {
        mediaUrl: branding.splashMediaUrl,
        mediaType: branding.splashMediaType,
        enabled: branding.splashEnabled,
        fit: branding.splashFit,
        maxDurationSec: branding.splashMaxDurationSec,
        skipEnabled: branding.splashSkipEnabled,
      },
      saveSplashMedia,
      resetSplashMedia,
      saveSplashSettings,
      heroPromo,
      saveHeroPromo,
      guestlistPassDefaults,
      saveGuestlistPassDefaults,
    }),
    [
      branding,
      configReady,
      features,
      isFeatureEnabled,
      saveFavicon,
      resetFavicon,
      saveLogo,
      resetLogo,
      saveAccent,
      saveLogoScale,
      saveSiteIdentity,
      saveHideTopGlassBar,
      showHeroFloatingCard,
      saveShowHeroFloatingCard,

      resetSplashMedia,
      saveSplashSettings,
      heroPromo,
      saveHeroPromo,
      guestlistPassDefaults,
      saveGuestlistPassDefaults,
    ],
  )

  return (
    <AppConfigContext.Provider value={value}>
      {children}
    </AppConfigContext.Provider>
  )
}

export function useAppConfig() {
  const context = useContext(AppConfigContext)
  if (!context) {
    throw new Error('useAppConfig must be used inside AppConfigProvider')
  }
  return context
}
