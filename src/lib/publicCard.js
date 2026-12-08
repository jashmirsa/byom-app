import { useEffect, useState } from 'react'
import { fetchMediaRows } from './mediaRows'
import { profileToUser } from './profiles'
import { supabase } from './supabase'
import { logError } from './sync'

// Public lookup of an approved user's card by username (case-insensitive).
export async function fetchCardOwner(slug) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .ilike('username', slug)
    .eq('status', 'approved')
    .maybeSingle()
  logError('load card owner', error)
  return data ? profileToUser(data) : null
}

export async function fetchUpcomingGigCount(ownerId) {
  const { data, error } = await supabase.rpc('upcoming_gig_count', { profile_id: ownerId })
  logError('count upcoming gigs', error)
  return Number(data) || 0
}

// Anonymous visitors write a booking enquiry into the owner's notifications.
export async function submitBookingEnquiry(ownerId, inquiry) {
  const { error } = await supabase.from('notifications').insert({
    user_id: ownerId,
    category: 'bookings',
    title: inquiry.eventName || 'Booking enquiry',
    body: inquiry.message || '',
    payload: inquiry,
  })
  logError('send booking enquiry', error)
  return !error
}

export function useCardMedia(ownerId) {
  const [media, setMedia] = useState(null)
  useEffect(() => {
    if (!ownerId) return undefined
    let cancelled = false
    fetchMediaRows(ownerId).then((result) => {
      if (!cancelled) setMedia(result)
    })
    return () => {
      cancelled = true
    }
  }, [ownerId])
  return media
}
