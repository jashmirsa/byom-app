import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { audienceMatches } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { logError } from '../lib/sync'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'

const NotificationsContext = createContext(null)

const EMPTY_STATE = { bookings: [], updates: [] }

// Booking enquiries are notifications in the 'bookings' category; the inquiry fields live in payload.
function bookingFromRow(row) {
  return {
    ...row.payload,
    id: row.id,
    createdAt: row.created_at,
    status: row.payload?.status ?? 'new',
    read: row.read_at !== null,
    archived: row.archived_at !== null,
  }
}

// Platform updates are 'system' notifications; the display category, audience and sender live in payload.
function updateFromRow(row) {
  const payload = row.payload ?? {}
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    category: payload.category ?? 'Pianoland',
    audience: payload.audience ?? 'all',
    sender: payload.sender ?? 'B.Y.O.M',
    createdAt: row.created_at,
    read: row.read_at !== null,
  }
}

// Drops the derived fields so only the inquiry itself is stored in payload.
function bookingPayload(booking) {
  const { id, createdAt, read, archived, ...payload } = booking
  return payload
}

function patchRow(id, columns) {
  return supabase
    .from('notifications')
    .update(columns)
    .eq('id', id)
    .then(({ error }) => logError('update notification', error))
}

export function NotificationsProvider({ children }) {
  const { currentUser, users } = useAuth()
  const userId = currentUser?.id ?? null
  const [state, setState] = useState(EMPTY_STATE)
  const stateRef = useRef(state)
  const usersRef = useRef(users)
  const userIdRef = useRef(userId)
  const { notify } = useToast()
  const notifyRef = useRef(notify)
  const [pulseKey, setPulseKey] = useState(0)
  usersRef.current = users
  userIdRef.current = userId
  notifyRef.current = notify

  // Loads the signed-in user's notifications. The user_id filter keeps admins from seeing other accounts' rows.
  const load = useCallback(async (ownerId) => {
    if (!ownerId) return
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', ownerId)
      .order('created_at', { ascending: false })
    logError('load notifications', error)
    const rows = data ?? []
    const next = {
      bookings: rows.filter((row) => row.category === 'bookings').map(bookingFromRow),
      updates: rows.filter((row) => row.category !== 'bookings').map(updateFromRow),
    }
    stateRef.current = next
    setState(next)
  }, [])

  useEffect(() => {
    if (!userId) {
      stateRef.current = EMPTY_STATE
      setState(EMPTY_STATE)
      return
    }
    load(userId)
  }, [userId, load])

  // Live inserts for this user: refresh the list, re-pulse the badge and toast the new item.
  useEffect(() => {
    if (!userId) return undefined
    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        (event) => {
          const row = event.new ?? {}
          load(userId)
          setPulseKey((key) => key + 1)
          const message =
            row.category === 'bookings' ? 'New booking enquiry' : `New notification: ${row.title ?? ''}`.trim()
          notifyRef.current(message, 'info')
        },
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId, load])

  const setLocal = useCallback((next) => {
    stateRef.current = next
    setState(next)
  }, [])

  const markAllBookingsRead = useCallback(() => {
    const current = stateRef.current
    const unread = current.bookings.filter((item) => !item.read)
    if (unread.length === 0) return
    setLocal({ ...current, bookings: current.bookings.map((item) => ({ ...item, read: true })) })
    supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .in('id', unread.map((item) => item.id))
      .then(({ error }) => logError('mark bookings read', error))
  }, [setLocal])

  const acceptBooking = useCallback(
    (id) => {
      const current = stateRef.current
      const booking = current.bookings.find((item) => item.id === id)
      if (!booking) return
      const readAt = new Date().toISOString()
      setLocal({
        ...current,
        bookings: current.bookings.map((item) =>
          item.id === id ? { ...item, status: 'accepted', read: true } : item,
        ),
      })
      patchRow(id, {
        payload: { ...bookingPayload(booking), status: 'accepted' },
        read_at: booking.read ? undefined : readAt,
      })
    },
    [setLocal],
  )

  const setBookingRead = useCallback(
    (id, read) => {
      const current = stateRef.current
      setLocal({
        ...current,
        bookings: current.bookings.map((item) => (item.id === id ? { ...item, read } : item)),
      })
      patchRow(id, { read_at: read ? new Date().toISOString() : null })
    },
    [setLocal],
  )

  const setBookingArchived = useCallback(
    (id, archived) => {
      const current = stateRef.current
      setLocal({
        ...current,
        bookings: current.bookings.map((item) => (item.id === id ? { ...item, archived } : item)),
      })
      patchRow(id, { archived_at: archived ? new Date().toISOString() : null })
    },
    [setLocal],
  )

  const setUpdateRead = useCallback(
    (id, read) => {
      const current = stateRef.current
      setLocal({
        ...current,
        updates: current.updates.map((item) => (item.id === id ? { ...item, read } : item)),
      })
      patchRow(id, { read_at: read ? new Date().toISOString() : null })
    },
    [setLocal],
  )

  const markAllUpdatesRead = useCallback(() => {
    const current = stateRef.current
    const unread = current.updates.filter((item) => !item.read)
    setLocal({ ...current, updates: current.updates.map((item) => ({ ...item, read: true })) })
    if (unread.length === 0) return
    supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .in('id', unread.map((item) => item.id))
      .then(({ error }) => logError('mark updates read', error))
  }, [setLocal])

  // Sends an update to every account the audience matches, then reloads the signed-in user's list.
  const pushUpdate = useCallback(
    async ({ title, body, category = 'Pianoland', audience = 'all' }) => {
      const rows = usersRef.current
        .filter((user) => audienceMatches(user, audience))
        .map((user) => ({
          user_id: user.id,
          category: 'system',
          title,
          body,
          payload: { category, audience, sender: 'B.Y.O.M' },
        }))
      if (rows.length > 0) {
        const { error } = await supabase.from('notifications').insert(rows)
        logError('push update', error)
      }
      await load(userIdRef.current)
      return rows.length
    },
    [load],
  )

  const value = useMemo(() => {
    const unreadBookings = state.bookings.filter((booking) => !booking.read && !booking.archived).length
    const unreadUpdates = state.updates.filter((item) => !item.read).length
    return {
      bookings: state.bookings,
      updates: state.updates,
      unreadCount: unreadBookings + unreadUpdates,
      pulseKey,
      markAllBookingsRead,
      acceptBooking,
      setBookingRead,
      setBookingArchived,
      setUpdateRead,
      markAllUpdatesRead,
      pushUpdate,
    }
  }, [
    state,
    pulseKey,
    acceptBooking,
    setBookingRead,
    setBookingArchived,
    setUpdateRead,
    markAllBookingsRead,
    markAllUpdatesRead,
    pushUpdate,
  ])

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}

export function useNotifications() {
  const context = useContext(NotificationsContext)
  if (!context) throw new Error('useNotifications must be used inside NotificationsProvider')
  return context
}
