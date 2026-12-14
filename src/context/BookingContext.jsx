import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  CANCELLATION_REASON_MAX_LENGTH,
  CANCELLED_STATUS,
  COMPLETED_STATUS,
  RESTORED_STATUS,
  canManageGig,
  hasGigPassed,
  isCancelledGig,
  isPromoter,
  parseBudget,
} from '../lib/bookings'
import { supabase } from '../lib/supabase'
import { logError, newId } from '../lib/sync'
import { errorMessage, persistRows } from '../lib/persistRows'
import { useAuth } from './AuthContext'

const BookingContext = createContext(null)
const EMPTY_STATE = { gigs: [], contacts: [] }

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()

// Links a venue and an organizer in both directions; ignores duplicates and same-type pairs.
function linkContactPair(contacts, firstId, secondId) {
  const first = contacts.find((contact) => contact.id === firstId)
  const second = contacts.find((contact) => contact.id === secondId)
  if (!first || !second || isPromoter(first) === isPromoter(second)) return contacts

  const venueId = isPromoter(first) ? second.id : first.id
  const promoterId = isPromoter(first) ? first.id : second.id
  return contacts.map((contact) => {
    if (contact.id === venueId && !contact.linkedPromoterIds.includes(promoterId)) {
      return { ...contact, linkedPromoterIds: [...contact.linkedPromoterIds, promoterId] }
    }
    if (contact.id === promoterId && !contact.linkedVenueIds.includes(venueId)) {
      return { ...contact, linkedVenueIds: [...contact.linkedVenueIds, venueId] }
    }
    return contact
  })
}

// Row <-> record mapping. Columns without a home in the schema live in details jsonb.
function gigFromRow(row) {
  const details = row.details ?? {}
  return {
    id: row.id,
    ownerId: row.owner_id ?? null,
    eventName: row.title ?? '',
    venue: row.venue ?? '',
    city: row.city ?? '',
    date: row.gig_date ?? '',
    time: row.start_time ? row.start_time.slice(0, 5) : '',
    endTime: row.end_time ? row.end_time.slice(0, 5) : '',
    promoterName: details.promoterName ?? '',
    promoterPhone: details.promoterPhone ?? '',
    promoterEmail: details.promoterEmail ?? '',
    fee: Number(row.fee) || 0,
    currency: row.currency ?? 'ZAR',
    status: row.status ?? '',
    notes: details.notes ?? '',
    flyerUrl: row.flyer_url ?? '',
    cancelledAt: row.cancelled_at ?? null,
    cancellationReason: row.cancellation_reason ?? '',
  }
}

function gigToRow(ownerId, gig) {
  return {
    owner_id: ownerId,
    title: gig.eventName,
    venue: gig.venue,
    city: gig.city,
    gig_date: gig.date || null,
    start_time: gig.time || '20:00',
    end_time: gig.endTime || '',
    fee: gig.fee ?? 0,
    currency: gig.currency || 'ZAR',
    status: gig.status || 'Pending',
    flyer_url: gig.flyerUrl || null,
    cancelled_at: gig.cancelledAt || null,
    cancellation_reason: gig.cancellationReason ?? '',
    details: {
      promoterName: gig.promoterName,
      promoterPhone: gig.promoterPhone,
      promoterEmail: gig.promoterEmail,
      notes: gig.notes,
    },
  }
}

function contactFromRow(row) {
  const details = row.details ?? {}
  return {
    id: row.id,
    name: row.name ?? '',
    type: details.type ?? (row.kind === 'promoter' ? 'Promoter' : 'Club'),
    city: row.city ?? '',
    phone: row.phone ?? '',
    email: row.email ?? '',
    pastBookings: Number(details.pastBookings) || 0,
    notes: details.notes ?? '',
    linkedVenueIds: details.linkedVenueIds ?? [],
    linkedPromoterIds: details.linkedPromoterIds ?? [],
  }
}

function contactToRow(ownerId, contact) {
  return {
    owner_id: ownerId,
    kind: isPromoter(contact) ? 'promoter' : 'venue',
    name: contact.name,
    email: contact.email,
    phone: contact.phone,
    city: contact.city,
    details: {
      type: contact.type,
      pastBookings: contact.pastBookings,
      notes: contact.notes,
      linkedVenueIds: contact.linkedVenueIds,
      linkedPromoterIds: contact.linkedPromoterIds,
    },
  }
}

// Fills every column the schema requires so no null reaches the gigs table.
function toGigRecord(input, id) {
  const { fee, currency } = parseBudget(input.fee, input.currency || 'ZAR')
  return {
    id,
    eventName: (input.eventName || '').trim(),
    venue: input.venue?.trim() || 'TBA',
    city: input.city?.trim() || '',
    date: input.date || '',
    time: input.time?.trim() || '20:00',
    endTime: input.endTime?.trim() || '',
    promoterName: (input.promoterName || '').trim(),
    promoterPhone: (input.promoterPhone || '').trim(),
    promoterEmail: (input.promoterEmail || '').trim(),
    fee,
    currency,
    status: input.status || 'Pending',
    notes: (input.notes || '').trim(),
    flyerUrl: input.flyerUrl || '',
  }
}

function toContactRecord(input, id) {
  return {
    id,
    name: input.name.trim(),
    type: input.type,
    city: input.city.trim(),
    phone: (input.phone || '').trim(),
    email: (input.email || '').trim(),
    pastBookings: Number(input.pastBookings) || 0,
    notes: (input.notes || '').trim(),
    linkedVenueIds: [],
    linkedPromoterIds: [],
  }
}

// Counts one more booking and fills only the details the contact is missing.
function recordBooking(contact, details) {
  return {
    ...contact,
    city: contact.city || details.city,
    phone: contact.phone || details.phone,
    email: contact.email || details.email,
    pastBookings: (Number(contact.pastBookings) || 0) + 1,
  }
}

// Upserts the venue and promoter for a saved gig, then links them both ways.
// The promoter is only stored when savePromoter is true; the venue is always upserted.
function syncContactsForGig(contacts, gig, { savePromoter = true } = {}) {
  const next = [...contacts]
  const details = { city: gig.city, phone: gig.promoterPhone, email: gig.promoterEmail }

  const venueIndex = next.findIndex((contact) => !isPromoter(contact) && sameName(contact.name, gig.venue))
  let venueId
  if (venueIndex >= 0) {
    next[venueIndex] = recordBooking(next[venueIndex], details)
    venueId = next[venueIndex].id
  } else {
    const venue = toContactRecord({ ...details, name: gig.venue, type: 'Club', pastBookings: 1, notes: '' }, newId())
    next.push(venue)
    venueId = venue.id
  }

  if (!gig.promoterName || !savePromoter) return next

  let promoterId
  const promoterIndex = next.findIndex((contact) => isPromoter(contact) && sameName(contact.name, gig.promoterName))
  if (promoterIndex >= 0) {
    next[promoterIndex] = recordBooking(next[promoterIndex], details)
    promoterId = next[promoterIndex].id
  } else {
    const promoter = toContactRecord(
      { ...details, name: gig.promoterName, type: 'Promoter', pastBookings: 1, notes: `Books ${gig.venue}` },
      newId(),
    )
    next.push(promoter)
    promoterId = promoter.id
  }

  return linkContactPair(next, venueId, promoterId)
}

// Contact links hold client ids for contacts created in the same save; swap in the database ids.
function remapContactLinks(contact, idMap) {
  const remap = (ids) => ids.map((id) => idMap.get(id) ?? id)
  return { ...contact, linkedVenueIds: remap(contact.linkedVenueIds), linkedPromoterIds: remap(contact.linkedPromoterIds) }
}

export function BookingProvider({ children }) {
  const { currentUser } = useAuth()
  const userId = currentUser?.id ?? null
  const [state, setState] = useState(EMPTY_STATE)
  const [loadError, setLoadError] = useState('')
  const stateRef = useRef(state)
  const userIdRef = useRef(userId)
  const currentUserRef = useRef(currentUser)
  currentUserRef.current = currentUser

  // Load the signed-in user's gigs and contacts. A failed load keeps what is already shown.
  useEffect(() => {
    userIdRef.current = userId
    if (!userId) {
      stateRef.current = EMPTY_STATE
      setState(EMPTY_STATE)
      setLoadError('')
      return undefined
    }
    let cancelled = false
    Promise.all([
      supabase.from('gigs').select('*').eq('owner_id', userId).order('gig_date', { ascending: true }),
      supabase.from('contacts').select('*').eq('owner_id', userId).order('created_at', { ascending: true }),
    ]).then(([gigResult, contactResult]) => {
      if (cancelled) return
      const failure = gigResult.error || contactResult.error
      if (failure) {
        logError('load gigs and contacts', failure)
        setLoadError(errorMessage(failure))
        return
      }
      setLoadError('')
      const next = {
        gigs: (gigResult.data ?? []).map(gigFromRow),
        contacts: (contactResult.data ?? []).map(contactFromRow),
      }
      stateRef.current = next
      setState(next)
    })
    return () => {
      cancelled = true
    }
  }, [userId])

  // Saves gigs, then contacts, and only then updates state with the rows the database returned.
  const commit = useCallback(async (next) => {
    const prev = stateRef.current
    const ownerId = userIdRef.current
    if (!ownerId) return { ok: false, error: 'Sign in to save changes.' }

    const gigs = await persistRows({
      table: 'gigs',
      ownerId,
      prev: prev.gigs,
      next: next.gigs,
      toRow: gigToRow,
      fromRow: gigFromRow,
    })
    if (gigs.error) {
      logError('save gigs', gigs.error)
      return { ok: false, error: errorMessage(gigs.error) }
    }
    stateRef.current = { ...prev, gigs: gigs.items }
    setState(stateRef.current)

    const contacts = await persistRows({
      table: 'contacts',
      ownerId,
      prev: prev.contacts,
      next: next.contacts,
      toRow: contactToRow,
      fromRow: contactFromRow,
      remapLinks: remapContactLinks,
    })
    if (contacts.error) {
      logError('save contacts', contacts.error)
      return { ok: false, error: errorMessage(contacts.error) }
    }
    const committed = { gigs: gigs.items, contacts: contacts.items }
    stateRef.current = committed
    setState(committed)
    return { ok: true, state: committed }
  }, [])

  // Marks gigs whose start time has passed as Completed. Runs on load, after gig changes, and once a minute.
  const completingRef = useRef(false)
  useEffect(() => {
    if (!userId || loadError) return undefined
    const completePassedGigs = async () => {
      if (completingRef.current) return
      const current = stateRef.current
      const passedIds = new Set(
        current.gigs
          .filter((gig) => gig.status !== COMPLETED_STATUS && !isCancelledGig(gig) && hasGigPassed(gig))
          .map((gig) => gig.id),
      )
      if (passedIds.size === 0) return

      completingRef.current = true
      try {
        await commit({
          ...current,
          gigs: current.gigs.map((gig) => (passedIds.has(gig.id) ? { ...gig, status: COMPLETED_STATUS } : gig)),
        })
      } finally {
        completingRef.current = false
      }
    }

    completePassedGigs()
    const timer = setInterval(completePassedGigs, 60_000)
    return () => clearInterval(timer)
  }, [userId, loadError, state.gigs, commit])

  // Each action resolves only after the database confirms the change.
  const addGig = useCallback(
    async (input, options = {}) => {
      const current = stateRef.current
      const gig = toGigRecord(input, newId())
      const contacts = syncContactsForGig(current.contacts, gig, options)
      const result = await commit({ gigs: [...current.gigs, gig], contacts })
      if (!result.ok) return result
      return { ok: true, gig: result.state.gigs[result.state.gigs.length - 1] }
    },
    [commit],
  )

  // Cancelled gigs are read-only until they are restored.
  const updateGig = useCallback(
    (id, input) => {
      const current = stateRef.current
      const existing = current.gigs.find((gig) => gig.id === id)
      if (existing && isCancelledGig(existing)) {
        return Promise.resolve({ ok: false, error: 'Restore this gig before editing it.' })
      }
      return commit({ ...current, gigs: current.gigs.map((gig) => (gig.id === id ? toGigRecord(input, id) : gig)) })
    },
    [commit],
  )

  const setGigStatus = useCallback(
    (id, status) => {
      const current = stateRef.current
      const existing = current.gigs.find((gig) => gig.id === id)
      if (existing && isCancelledGig(existing)) {
        return Promise.resolve({ ok: false, error: 'Restore this gig before changing its status.' })
      }
      return commit({ ...current, gigs: current.gigs.map((gig) => (gig.id === id ? { ...gig, status } : gig)) })
    },
    [commit],
  )

  // Keeps the record and only changes status, timestamp and reason, so the gig stays in the list.
  const cancelGig = useCallback(
    (id, reason = '') => {
      const current = stateRef.current
      const gig = current.gigs.find((item) => item.id === id)
      if (!gig) return Promise.resolve({ ok: false, error: 'Gig not found.' })
      if (!canManageGig(gig, currentUserRef.current)) {
        return Promise.resolve({ ok: false, error: 'Only the gig owner or an admin can cancel this gig.' })
      }
      if (isCancelledGig(gig)) return Promise.resolve({ ok: false, error: 'This gig is already cancelled.' })
      const cancelled = {
        ...gig,
        status: CANCELLED_STATUS,
        cancelledAt: new Date().toISOString(),
        cancellationReason: String(reason ?? '').trim().slice(0, CANCELLATION_REASON_MAX_LENGTH),
      }
      return commit({ ...current, gigs: current.gigs.map((item) => (item.id === id ? cancelled : item)) })
    },
    [commit],
  )

  // Returns the gig to RESTORED_STATUS and clears the cancellation details.
  const restoreGig = useCallback(
    (id) => {
      const current = stateRef.current
      const gig = current.gigs.find((item) => item.id === id)
      if (!gig) return Promise.resolve({ ok: false, error: 'Gig not found.' })
      if (!canManageGig(gig, currentUserRef.current)) {
        return Promise.resolve({ ok: false, error: 'Only the gig owner or an admin can restore this gig.' })
      }
      if (!isCancelledGig(gig)) return Promise.resolve({ ok: false, error: 'This gig is not cancelled.' })
      const restored = { ...gig, status: RESTORED_STATUS, cancelledAt: null, cancellationReason: '' }
      return commit({ ...current, gigs: current.gigs.map((item) => (item.id === id ? restored : item)) })
    },
    [commit],
  )

  const deleteGig = useCallback(
    (id) => {
      const current = stateRef.current
      return commit({ ...current, gigs: current.gigs.filter((gig) => gig.id !== id) })
    },
    [commit],
  )

  // Links are symmetric, so dropping the id from both arrays clears it from every related record.
  const deleteContact = useCallback(
    (id) => {
      const current = stateRef.current
      return commit({
        ...current,
        contacts: current.contacts
          .filter((contact) => contact.id !== id)
          .map((contact) => ({
            ...contact,
            linkedVenueIds: contact.linkedVenueIds.filter((linkedId) => linkedId !== id),
            linkedPromoterIds: contact.linkedPromoterIds.filter((linkedId) => linkedId !== id),
          })),
      })
    },
    [commit],
  )

  const addContact = useCallback(
    async (input) => {
      const current = stateRef.current
      const contact = toContactRecord(input, newId())
      const contacts = (input.linkedIds ?? []).reduce(
        (list, linkedId) => linkContactPair(list, contact.id, linkedId),
        [...current.contacts, contact],
      )
      const result = await commit({ ...current, contacts })
      if (!result.ok) return result
      return { ok: true, contact: result.state.contacts[result.state.contacts.length - 1] }
    },
    [commit],
  )

  // Type is fixed on edit, so link sides never change; existing links are kept as they are.
  const updateContact = useCallback(
    (id, input) => {
      const current = stateRef.current
      const existing = current.contacts.find((contact) => contact.id === id)
      if (!existing) return Promise.resolve({ ok: false, error: 'Contact not found.' })
      const record = {
        ...toContactRecord({ ...input, type: existing.type }, id),
        linkedVenueIds: existing.linkedVenueIds,
        linkedPromoterIds: existing.linkedPromoterIds,
      }
      return commit({
        ...current,
        contacts: current.contacts.map((contact) => (contact.id === id ? record : contact)),
      })
    },
    [commit],
  )

  // Re-writes every contact row so the whole directory is confirmed in the database.
  const saveContacts = useCallback(() => {
    const current = stateRef.current
    return commit({ ...current, contacts: current.contacts.map((contact) => ({ ...contact })) })
  }, [commit])

  const value = useMemo(
    () => ({
      gigs: state.gigs,
      contacts: state.contacts,
      loadError,
      addGig,
      updateGig,
      setGigStatus,
      cancelGig,
      restoreGig,
      deleteGig,
      addContact,
      updateContact,
      saveContacts,
      deleteContact,
    }),
    [
      state,
      loadError,
      addGig,
      updateGig,
      setGigStatus,
      cancelGig,
      restoreGig,
      deleteGig,
      addContact,
      updateContact,
      saveContacts,
      deleteContact,
    ],
  )

  return <BookingContext.Provider value={value}>{children}</BookingContext.Provider>
}

export function useBooking() {
  const context = useContext(BookingContext)
  if (!context) throw new Error('useBooking must be used inside BookingProvider')
  return context
}
