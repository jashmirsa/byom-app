// Affiliate attribution. A `?ref=<promoter-slug>` link is remembered per event for 30 days, so the
// sale is still credited if the buyer comes back to the page before paying.
const REF_TTL_MS = 30 * 24 * 60 * 60 * 1000
const storageKey = (eventSlug) => `ticketbro:ref:${eventSlug}`

export function rememberAffiliateRef(eventSlug, ref) {
  const clean = String(ref ?? '').trim().toLowerCase()
  if (!clean || typeof localStorage === 'undefined') return
  localStorage.setItem(storageKey(eventSlug), JSON.stringify({ ref: clean, savedAt: Date.now() }))
}

export function getAffiliateRef(eventSlug) {
  if (typeof localStorage === 'undefined') return ''
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey(eventSlug)) ?? 'null')
    if (!stored || Date.now() - stored.savedAt > REF_TTL_MS) return ''
    return stored.ref ?? ''
  } catch {
    return ''
  }
}
