import { isPastGig, sortGigs } from './bookings'
import { loadJson, saveJson } from './storage'
import { parseIsoDate } from './format'

export const REMINDER_STORAGE_KEY = 'byom-gig-reminders-dismissed'
const REMINDER_WINDOW_DAYS = 2
const DAY_MS = 24 * 60 * 60 * 1000
// Only bookings that are actually locked in get reminders; pencilled holds do not.
const REMINDER_STATUSES = ['Confirmed', 'Deposit Paid']

export const REMINDER_LABELS = { 0: 'Today', 1: 'Tomorrow', 2: 'In 2 days' }

// Whole calendar days from today to the gig date (0 = day of the gig).
export function daysUntilGig(gig, today) {
  return Math.round((parseIsoDate(gig.date) - today) / DAY_MS)
}

// Gigs that fall on the day of, one day before, or two days before today.
export function getReminderCandidates(gigs, today) {
  return sortGigs(gigs)
    .filter((gig) => REMINDER_STATUSES.includes(gig.status) && gig.date && !isPastGig(gig, today))
    .map((gig) => ({ gig, days: daysUntilGig(gig, today) }))
    .filter(({ days }) => days >= 0 && days <= REMINDER_WINDOW_DAYS)
}

export function loadDismissedReminders() {
  const stored = loadJson(REMINDER_STORAGE_KEY, {})
  return stored && typeof stored === 'object' ? stored : {}
}

// Keys look like `${gigId}|${YYYY-MM-DD}`. Only today's keys are kept, so the store stays small.
export function reminderKey(gigId, todayIso) {
  return `${gigId}|${todayIso}`
}

export function dismissReminder(current, gigId, todayIso) {
  const next = Object.fromEntries(Object.entries(current).filter(([key]) => key.endsWith(`|${todayIso}`)))
  next[reminderKey(gigId, todayIso)] = true
  saveJson(REMINDER_STORAGE_KEY, next)
  return next
}
