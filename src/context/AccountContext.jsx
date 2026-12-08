import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { initialLinks } from '../data/mockData'
import { createBlankBrandKit, DEFAULT_CARD_VISIBILITY } from '../lib/brandKit'
import { DEFAULT_THEME_SETTINGS, applyThemeSettings, THEME_PRESETS } from '../lib/themeSettings'
import { supabase } from '../lib/supabase'
import { errorMessage } from '../lib/persistRows'
import { isDataUrl, logError, newId, uploadIfDataUrl } from '../lib/sync'
import { loadJson, saveJson } from '../lib/storage'
import { useAuth } from './AuthContext'

// Brand images saved as data URLs are uploaded to byom-media under the user's own folder.
const IMAGE_UPLOADS = {
  profilePicture: { file: 'profile.jpg', maxDimension: 512 },
  logo: { file: 'logo.png', maxDimension: 400 },
  coverPhoto: { file: 'cover.jpg', maxDimension: 1400 },
}

const AccountContext = createContext(null)

export const ACCOUNT_TYPES = {
  DJ: 'dj',
  INFLUENCER: 'influencer',
}

// Get theme preset ID based on account type. Influencers get creator-focused themes by default.
function getDefaultThemeForAccountType(accountType) {
  if (accountType === ACCOUNT_TYPES.INFLUENCER) {
    return 'creator-rose'
  }
  return 'obsidian'
}

// Signed-out fallback so public pages and the theme still resolve.
const SIGNED_OUT_ACCOUNT = {
  accountType: ACCOUNT_TYPES.DJ,
  brandKit: createBlankBrandKit(),
  themeSettings: DEFAULT_THEME_SETTINGS,
  cardVisibility: DEFAULT_CARD_VISIBILITY,
}

// Account data (account type, brand kit, theme, card visibility) lives on the signed-in user record.
export function AccountProvider({ children }) {
  const { currentUser, updateUser, saveProfileChanges } = useAuth()
  // Older user records may lack newer visibility keys, so merge them with the defaults.
  const account = currentUser
    ? { ...currentUser, cardVisibility: { ...DEFAULT_CARD_VISIBILITY, ...currentUser.cardVisibility } }
    : SIGNED_OUT_ACCOUNT
  
  // For influencers, apply creator theme if they haven't customized it
  let themeSettings = account.themeSettings
  if (account.accountType === ACCOUNT_TYPES.INFLUENCER && themeSettings.preset === 'obsidian') {
    themeSettings = { ...themeSettings, preset: 'creator-rose' }
  }

  useEffect(() => {
    applyThemeSettings(themeSettings)
  }, [themeSettings])

  const updateCurrent = useCallback(
    (patch) => {
      if (currentUser) updateUser(currentUser.id, patch)
    },
    [currentUser, updateUser],
  )

  // Account type is locked after registration and cannot be changed via regular user workflow.
  // This function is only used in admin context for testing purposes.
  const setAccountType = useCallback(
    (accountType) => {
      // No-op for regular users. Only admin can change account type.
      // This prevents accidental or intentional role-switching after account creation.
      if (currentUser?.role === 'admin') {
        updateCurrent({ accountType })
      }
    },
    [updateCurrent, currentUser],
  )

  // Uploads any new images first, so only public URLs ever reach the database. Resolves with { ok, error }.
  const updateBrandKit = useCallback(
    async (patch) => {
      if (!currentUser) return { ok: false, error: 'Sign in to save your brand kit.' }

      const urlPatch = {}
      const failed = []
      for (const [key, { file, maxDimension }] of Object.entries(IMAGE_UPLOADS)) {
        if (!isDataUrl(patch[key])) continue
        const url = await uploadIfDataUrl(patch[key], `${currentUser.id}/${file}`, { maxDimension })
        if (url) urlPatch[key] = url
        else failed.push(key)
      }
      if (failed.length > 0) {
        return { ok: false, error: 'An image could not be uploaded. Nothing was saved, so please try again.' }
      }

      if (typeof patch.bookingEmail === 'string') {
        const { error } = await supabase
          .from('profiles')
          .update({ booking_email: patch.bookingEmail })
          .eq('id', currentUser.id)
        if (error) {
          logError('save booking email', error)
          return { ok: false, error: errorMessage(error) }
        }
      }

      updateCurrent((user) => ({ brandKit: { ...user.brandKit, ...patch, ...urlPatch } }))
      const result = await saveProfileChanges()
      return { ...result, urls: urlPatch }
    },
    [currentUser, updateCurrent, saveProfileChanges],
  )

  const updateThemeSettings = useCallback(
    (patch) => updateCurrent((user) => ({ themeSettings: { ...user.themeSettings, ...patch } })),
    [updateCurrent],
  )

  const resetThemeSettings = useCallback(
    () => updateCurrent({ themeSettings: { ...DEFAULT_THEME_SETTINGS } }),
    [updateCurrent],
  )

  const updateCardVisibility = useCallback(
    (key, visible) => updateCurrent((user) => ({ cardVisibility: { ...user.cardVisibility, [key]: visible } })),
    [updateCurrent],
  )

  // Links live on the profile row. The localStorage copy is a per-browser backup used only when the row is null.
  const userId = currentUser?.id ?? null
  const remoteLinks = currentUser?.importantLinks
  const [linkState, setLinkState] = useState({ userId: null, links: [] })
  const linkStateRef = useRef(linkState)

  const setLinksFor = useCallback((owner, links) => {
    linkStateRef.current = { userId: owner, links }
    setLinkState(linkStateRef.current)
  }, [])

  // Starter links appear only while the profile has never saved links (null).
  useEffect(() => {
    if (!userId || linkStateRef.current.userId === userId) return
    const backup = loadJson(`byom_important_links_${userId}`, null)
    setLinksFor(userId, remoteLinks ?? backup ?? initialLinks)
  }, [userId, remoteLinks, setLinksFor])

  const importantLinks = userId && linkState.userId === userId ? linkState.links : null

  // Awaited write of the full list. Resolves with { ok, error }.
  const saveImportantLinks = useCallback(
    async (links) => {
      const id = userId || (await supabase.auth.getUser()).data?.user?.id
      if (!id) return { ok: false, error: 'Sign in to save your links.' }
      setLinksFor(id, links)
      saveJson(`byom_important_links_${id}`, links)
      const { error } = await supabase
        .from('profiles')
        .update({ important_links: links })
        .eq('id', id)
        .select()
        .single()
      if (error) {
        logError('save important links', error)
        return { ok: false, error: errorMessage(error) }
      }
      return { ok: true }
    },
    [userId, setLinksFor],
  )

  // Edits the hydrated list only, so a click before the links load can never overwrite them.
  const editImportantLinks = useCallback(
    (buildNext) => {
      const current = linkStateRef.current
      if (!userId || current.userId !== userId) {
        return Promise.resolve({ ok: false, error: 'Your links are still loading. Try again.' })
      }
      return saveImportantLinks(buildNext(current.links))
    },
    [userId, saveImportantLinks],
  )

  const addImportantLink = useCallback(
    (link) => editImportantLinks((links) => [{ ...link, id: newId() }, ...links]),
    [editImportantLinks],
  )

  const updateImportantLink = useCallback(
    (id, patch) =>
      editImportantLinks((links) => links.map((link) => (link.id === id ? { ...link, ...patch } : link))),
    [editImportantLinks],
  )

  const deleteImportantLink = useCallback(
    (id) => editImportantLinks((links) => links.filter((link) => link.id !== id)),
    [editImportantLinks],
  )

  // Swaps a link with its neighbour; offset is -1 for up and 1 for down.
  const moveImportantLink = useCallback(
    (id, offset) =>
      editImportantLinks((links) => {
        const index = links.findIndex((link) => link.id === id)
        const target = index + offset
        if (index < 0 || target < 0 || target >= links.length) return links
        const next = [...links]
        const swap = next[target]
        next[target] = next[index]
        next[index] = swap
        return next
      }),
    [editImportantLinks],
  )

  const value = useMemo(
    () => ({
      importantLinks,
      saveImportantLinks,
      addImportantLink,
      updateImportantLink,
      deleteImportantLink,
      moveImportantLink,
      accountType: account.accountType,
      setAccountType,
      isDJ: account.accountType === ACCOUNT_TYPES.DJ,
      isVerified: Boolean(currentUser?.isVerified),
      brandKit: account.brandKit,
      updateBrandKit,
      saveAccount: saveProfileChanges,
      themeSettings: account.themeSettings,
      updateThemeSettings,
      resetThemeSettings,
      cardVisibility: account.cardVisibility,
      updateCardVisibility,
    }),
    [
      account,
      currentUser,
      setAccountType,
      updateBrandKit,
      saveProfileChanges,
      updateThemeSettings,
      resetThemeSettings,
      updateCardVisibility,
      importantLinks,
      saveImportantLinks,
      addImportantLink,
      updateImportantLink,
      deleteImportantLink,
    ],
  )

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>
}

export function useAccount() {
  const context = useContext(AccountContext)
  if (!context) {
    throw new Error('useAccount must be used within an AccountProvider')
  }
  return context
}
