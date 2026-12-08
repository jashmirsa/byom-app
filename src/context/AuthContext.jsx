import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { normalizeSlug } from '../lib/brandKit'
import { MIN_PASSWORD_LENGTH, ROLES, isEmailTaken, isUsernameTaken, normalizeEmail } from '../lib/auth'
import { changedColumns, profileToUser, userToProfile } from '../lib/profiles'
import { supabase, supabaseAdminClient } from '../lib/supabase'
import { logError, WRITE_DELAY } from '../lib/sync'
import { errorMessage } from '../lib/persistRows'
import { loadJson, saveJson } from '../lib/storage'
import { WORKSPACES } from '../data/navigation'
import SplashIntro from '../components/SplashIntro'

const AuthContext = createContext(null)
const WORKSPACE_KEY = 'byom.workspace.v1'

// Metadata read by the handle_new_user trigger to create the profile row.
function profileMeta(input) {
  return {
    username: normalizeSlug(input.username || input.displayName),
    display_name: input.displayName.trim(),
    account_type: input.accountType ?? 'dj',
    city: input.city ?? '',
    booking_email: normalizeEmail(input.email),
  }
}

function friendlyAuthError(error) {
  const message = error?.message ?? ''
  if (/already registered|already exists/i.test(message)) return 'An account with that email already exists.'
  if (/database error|duplicate key|username/i.test(message)) {
    return 'That username is already taken, or the account could not be created.'
  }
  return message || 'The account could not be created.'
}

// RLS limits this to approved profiles, plus the signed-in user's own row and everything for admins.
async function fetchProfiles() {
  const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: true })
  logError('load profiles', error)
  return (data ?? []).map(profileToUser)
}

export function AuthProvider({ children }) {
  const [users, setUsers] = useState([])
  const [sessionUserId, setSessionUserId] = useState(null)
  const [ready, setReady] = useState(false)
  const [workspace, setWorkspace] = useState(() => loadJson(WORKSPACE_KEY, WORKSPACES.PERSONAL))
  const usersRef = useRef(users)
  const pendingRef = useRef(new Map())
  const timerRef = useRef(null)

  useEffect(() => {
    saveJson(WORKSPACE_KEY, workspace)
  }, [workspace])

  // Keeps the ref in step with state so back-to-back updates never read stale users.
  const commitUsers = useCallback((next) => {
    usersRef.current = next
    setUsers(next)
  }, [])

  // Writes queued profile edits. A failed write goes back into the queue so the next save retries it.
  const flushProfileWrites = useCallback(async () => {
    clearTimeout(timerRef.current)
    const entries = [...pendingRef.current.entries()]
    pendingRef.current.clear()
    const failures = await Promise.all(
      entries.map(async ([id, columns]) => {
        const { error } = await supabase.from('profiles').update(columns).eq('id', id)
        if (!error) return ''
        logError('save profile', error)
        pendingRef.current.set(id, { ...columns, ...pendingRef.current.get(id) })
        return errorMessage(error)
      }),
    )
    const failure = failures.find(Boolean)
    return failure ? { ok: false, error: failure } : { ok: true }
  }, [])

  // Awaited save for the profile edits queued by updateUser. Resolves with { ok, error }.
  const saveProfileChanges = useCallback(() => flushProfileWrites(), [flushProfileWrites])

  const queueProfileWrite = useCallback(
    (id, columns) => {
      if (Object.keys(columns).length === 0) return
      pendingRef.current.set(id, { ...pendingRef.current.get(id), ...columns })
      clearTimeout(timerRef.current)
      timerRef.current = setTimeout(flushProfileWrites, WRITE_DELAY)
    },
    [flushProfileWrites],
  )

  // Writes any pending profile edits before the page unloads.
  useEffect(() => {
    window.addEventListener('pagehide', flushProfileWrites)
    return () => window.removeEventListener('pagehide', flushProfileWrites)
  }, [flushProfileWrites])

  // Loads the visible user list and marks the given auth user as the session.
  const hydrate = useCallback(
    async (authUser) => {
      if (!authUser) {
        commitUsers([])
        setSessionUserId(null)
        return
      }
      const list = await fetchProfiles()
      commitUsers(list)
      setSessionUserId(list.some((user) => user.id === authUser.id) ? authUser.id : null)
    },
    [commitUsers],
  )

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      // Supabase warns against awaiting client calls inside this callback, so defer the work.
      setTimeout(() => {
        hydrate(session?.user ?? null).finally(() => setReady(true))
      }, 0)
    })
    return () => data.subscription.unsubscribe()
  }, [hydrate])

  const currentUser = useMemo(
    () => users.find((user) => user.id === sessionUserId) ?? null,
    [users, sessionUserId],
  )
  const isAdmin = currentUser?.role === ROLES.ADMIN
  const activeWorkspace = isAdmin && workspace === WORKSPACES.ADMIN ? WORKSPACES.ADMIN : WORKSPACES.PERSONAL

  const switchWorkspace = useCallback((next) => {
    setWorkspace(next === WORKSPACES.ADMIN ? WORKSPACES.ADMIN : WORKSPACES.PERSONAL)
  }, [])

  // Supabase keeps the session in localStorage, so "remember" is accepted for API compatibility only.
  const login = useCallback(
    async (email, password) => {
      const { data, error } = await supabase.auth.signInWithPassword({ email: normalizeEmail(email), password })
      if (error || !data.user) return { ok: false, error: 'Email or password is incorrect.' }
      await hydrate(data.user)
      return { ok: true }
    },
    [hydrate],
  )

  const requestPasswordReset = useCallback(async (email) => {
    const address = normalizeEmail(email)
    if (!address) return { ok: false, error: 'Enter your email address first.' }
    const { error } = await supabase.auth.resetPasswordForEmail(address, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) return { ok: false, error: 'We could not send a reset link. Check the email and try again.' }
    return { ok: true }
  }, [])

  const updatePassword = useCallback(async (password) => {
    if ((password ?? '').length < MIN_PASSWORD_LENGTH) {
      return { ok: false, error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` }
    }
    const { error } = await supabase.auth.updateUser({ password })
    return error ? { ok: false, error: 'The password could not be updated. Please request a new reset link.' } : { ok: true }
  }, [])

  const logout = useCallback(async () => {
    await supabase.auth.signOut()
    commitUsers([])
    setSessionUserId(null)
    setWorkspace(WORKSPACES.PERSONAL)
  }, [commitUsers])

  const validateNewAccount = useCallback((input, exceptId = null) => {
    const list = usersRef.current
    if (!input.displayName?.trim()) return 'Enter a display name.'
    const username = normalizeSlug(input.username || input.displayName)
    if (!username) return 'Choose a username with letters or numbers.'
    if (isUsernameTaken(list, username, exceptId)) return 'That username is already taken.'
    if (!input.email?.trim()) return 'Enter an email address.'
    if (isEmailTaken(list, input.email, exceptId)) return 'An account with that email already exists.'
    if ((input.password ?? '').length < MIN_PASSWORD_LENGTH) {
      return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
    }
    return null
  }, [])

  // Self sign-up. The handle_new_user trigger decides pending or approved from the platform setting.
  const signUp = useCallback(
    async (input) => {
      const error = validateNewAccount(input)
      if (error) return { ok: false, error }
      const { data, error: authError } = await supabase.auth.signUp({
        email: normalizeEmail(input.email),
        password: input.password,
        options: { data: profileMeta(input) },
      })
      if (authError) return { ok: false, error: friendlyAuthError(authError) }
      if (data.session) await hydrate(data.user)
      return { ok: true, needsConfirmation: !data.session }
    },
    [validateNewAccount, hydrate],
  )

  // Admin-created account. Uses the non-persistent admin client so the admin session is untouched.
  const createUserByAdmin = useCallback(
    async (input) => {
      const error = validateNewAccount(input)
      if (error) return { ok: false, error }
      const { data, error: authError } = await supabaseAdminClient.auth.signUp({
        email: normalizeEmail(input.email),
        password: input.password,
        options: { data: profileMeta(input) },
      })
      if (authError) return { ok: false, error: friendlyAuthError(authError) }
      const id = data.user?.id
      if (!id) return { ok: false, error: 'The account could not be created.' }

      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          role: input.role === ROLES.ADMIN ? ROLES.ADMIN : ROLES.USER,
          status: 'approved',
          is_verified: Boolean(input.isVerified),
        })
        .eq('id', id)
      logError('set new user access', updateError)

      const list = await fetchProfiles()
      commitUsers(list)
      return { ok: true, user: list.find((user) => user.id === id) ?? null }
    },
    [validateNewAccount, commitUsers],
  )

  // Accepts a patch object or a function of the current user. Optimistic, with a debounced write of changed columns.
  const updateUser = useCallback(
    (id, patch) => {
      const prev = usersRef.current.find((user) => user.id === id)
      if (!prev) return
      const nextPatch = typeof patch === 'function' ? patch(prev) : patch
      const next = { ...prev, ...nextPatch }
      commitUsers(usersRef.current.map((user) => (user.id === id ? next : user)))
      queueProfileWrite(id, changedColumns(userToProfile(prev), userToProfile(next)))
    },
    [commitUsers, queueProfileWrite],
  )

  const deleteUser = useCallback(
    async (id) => {
      const { error } = await supabase.rpc('admin_delete_user', { target: id })
      if (error) {
        console.error('[supabase] delete user:', error.message)
        return { ok: false, error: error.message }
      }
      commitUsers(usersRef.current.filter((user) => user.id !== id))
      if (id === sessionUserId) await logout()
      return { ok: true }
    },
    [commitUsers, sessionUserId, logout],
  )

  const setVerified = useCallback((id, isVerified) => updateUser(id, { isVerified }), [updateUser])
  const setStatus = useCallback((id, status) => updateUser(id, { status }), [updateUser])
  const approveUser = useCallback((id) => updateUser(id, { status: 'approved' }), [updateUser])
  const rejectUser = useCallback((id) => deleteUser(id), [deleteUser])

  const value = useMemo(
    () => ({
      users,
      currentUser,
      authReady: ready,
      isAdmin,
      activeWorkspace,
      switchWorkspace,
      isVerified: Boolean(currentUser?.isVerified),
      login,
      requestPasswordReset,
      updatePassword,
      logout,
      signUp,
      createUserByAdmin,
      validateNewAccount,
      updateUser,
      saveProfileChanges,
      deleteUser,
      setVerified,
      setStatus,
      approveUser,
      rejectUser,
    }),
    [
      users,
      currentUser,
      ready,
      isAdmin,
      activeWorkspace,
      switchWorkspace,
      login,
      requestPasswordReset,
      updatePassword,
      logout,
      signUp,
      createUserByAdmin,
      validateNewAccount,
      updateUser,
      saveProfileChanges,
      deleteUser,
      setVerified,
      setStatus,
      approveUser,
      rejectUser,
    ],
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
      <SplashIntro />
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return context
}
