// Pure TicketBro helpers. Money is always integer cents; ZAR is the only currency.

export const CURRENCY = 'ZAR'

// Optional buyer-paid processing fee. Basis points of the post-discount total, plus a fixed amount in cents.
export const PROCESSING_FEE = { basisPoints: 290, fixedCents: 100 }

export const LINEUP_ROLES = ['Headliner', 'Event Host', 'MC', 'Supporting DJ', 'Guest Act']
export const LINEUP_CONFIRMATIONS = ['Confirmed', 'Pending', 'Soundcheck time']

// Rows saved before the Event Host / MC split still carry the combined role.
export const normalizeLineupRole = (role) => (role === 'Event Host / MC' ? 'Event Host' : role)

// Accepts @handle, a bare handle, or an instagram.com URL. Returns the canonical URL, '' when empty, or null when invalid.
export function normalizeInstagramUrl(input) {
  const value = String(input ?? '').trim()
  if (!value) return ''
  const handle = value.match(/^@?([A-Za-z0-9._]{1,30})\/?$/)
  if (handle) return `https://instagram.com/${handle[1]}`
  const url = value.match(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([A-Za-z0-9._]{1,30})\/?(?:[?#].*)?$/i)
  return url ? `https://instagram.com/${url[1]}` : null
}
export const COMMISSION_TYPES = [
  { id: 'percent', label: '% of ticket price' },
  { id: 'fixed', label: 'Fixed R per ticket' },
]
export const CHECKOUT_FIELD_TYPES = ['text', 'dropdown', 'checkbox']
export const PROMO_TYPES = [
  { id: 'percent', label: 'Percentage off' },
  { id: 'fixed', label: 'Fixed amount off' },
]
export const TIER_COLORS = ['#8B5CF6', '#10B981', '#38BDF8', '#F59E0B', '#F43F5E', '#A1A1AA']
export const MAX_GALLERY_FILE_BYTES = 5 * 1024 * 1024

const SLUG_MAX = 60

// Converts a user-entered amount ("150", "150.5", "R 1 200,50") to integer cents. Returns null when invalid.
export function parseAmountToCents(input) {
  if (typeof input === 'number') return Number.isFinite(input) ? Math.round(input * 100) : null
  const cleaned = String(input ?? '')
    .replace(/[R\s]/gi, '')
    .replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  return Math.round(Number(cleaned) * 100)
}

// Always two decimals with a dot separator, e.g. "R 250.00" or "R 1,250.50".
export function formatCents(cents) {
  const amount = (Number(cents) || 0) / 100
  return `R ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function centsToInput(cents) {
  return ((Number(cents) || 0) / 100).toFixed(2)
}

export function slugify(text) {
  return String(text ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, '')
}

// Live formatting while typing. Keeps a trailing hyphen so "my event" can be typed; slugify() runs on blur.
export function formatSlugInput(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, SLUG_MAX)
}

export function isValidSlug(value) {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value ?? '') && value.length <= SLUG_MAX
}

// Promo codes -----------------------------------------------------------------

export const PROMO_CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{2,29}$/

// Readable code without look-alike characters (no O/0, I/1).
const PROMO_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function generatePromoCode(length = 8) {
  let code = ''
  const bytes = new Uint32Array(length)
  globalThis.crypto.getRandomValues(bytes)
  for (const value of bytes) code += PROMO_ALPHABET[value % PROMO_ALPHABET.length]
  return code
}

// Derived state for the admin list. Order matters: a paused code shows as paused even if it is also expired.
export function promoStatus(promo, now = Date.now()) {
  if (!promo.isActive) return { id: 'paused', label: 'Paused', tone: 'muted' }
  if (promo.validUntil && now > new Date(promo.validUntil).getTime()) return { id: 'expired', label: 'Expired', tone: 'muted' }
  if (promo.validFrom && now < new Date(promo.validFrom).getTime()) return { id: 'scheduled', label: 'Scheduled', tone: 'neutral' }
  if (promo.maxRedemptions != null && promo.redemptions >= promo.maxRedemptions) return { id: 'limit', label: 'Limit reached', tone: 'warn' }
  return { id: 'live', label: 'Active', tone: 'live' }
}

// Discount text for list rows and the public summary, e.g. "20% off" or "R 50 off".
export function formatPromoDiscount(promo) {
  return promo.discountType === 'percent' ? `${promo.discountValue}% off` : `${formatCents(promo.discountValue)} off`
}

// Derived tier state. Sold-out, upcoming and ended are computed from the sale window; hidden and closed are organizer toggles.
export function tierStatus(tier, soldCount = 0, now = new Date()) {
  if (tier.isHidden) return 'Hidden'
  if (tier.salesStart && new Date(tier.salesStart) > now) return 'Upcoming'
  if (tier.isClosed || (tier.salesEnd && new Date(tier.salesEnd) < now)) return 'Sales ended'
  if (tier.quantityCap !== null && tier.quantityCap !== undefined && soldCount >= tier.quantityCap) return 'Sold out'
  return 'Active'
}

// Effective tier view for status and display only. Never persist the result.
// Variations inherit the phase schedule and visibility when they leave their own blank.
export function withPhase(tier, phase) {
  if (!phase) return tier
  return {
    ...tier,
    salesStart: tier.salesStart ?? phase.opensAt ?? null,
    salesEnd: tier.salesEnd ?? phase.closesAt ?? null,
    isHidden: !!(tier.isHidden || phase.isHidden),
    isClosed: !!(tier.isClosed || phase.isClosed),
  }
}

// Aggregate phase state from its variations. Order matters: Hidden, Upcoming, Sales ended, Sold out, Active.
export function phaseStatus(phase, variations = [], soldCounts = {}, now = new Date()) {
  if (phase.isHidden) return 'Hidden'
  if (phase.opensAt && new Date(phase.opensAt) > now) return 'Upcoming'
  if (phase.isClosed || (phase.closesAt && new Date(phase.closesAt) < now)) return 'Sales ended'
  const live = variations.filter((tier) => !tier.isHidden)
  if (live.length > 0 && live.every((tier) => tier.quantityCap != null && (soldCounts[tier.id] ?? 0) >= tier.quantityCap)) {
    return 'Sold out'
  }
  return 'Active'
}

// Commission for one ticket sale. Percent values are basis points; fixed values are cents per ticket.
export function commissionCents(affiliate, ticketPriceCents, quantity = 1) {
  const qty = Math.max(0, Number(quantity) || 0)
  if (affiliate.commissionType === 'fixed') return Math.round(affiliate.commissionValue * qty)
  return Math.round((ticketPriceCents * qty * affiliate.commissionValue) / 10000)
}

// 24 random bytes encoded as base64url. Used as the value inside each ticket QR code.
export function generateQrToken() {
  const bytes = new Uint8Array(24)
  globalThis.crypto.getRandomValues(bytes)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function reorderList(list, fromIndex, toIndex) {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= list.length || toIndex >= list.length) {
    return list
  }
  const next = [...list]
  const [moved] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, moved)
  return next
}

// Strips anything outside a small allowlist so description HTML is safe to store and render.
const ALLOWED_TAGS = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'H1', 'H2', 'H3', 'UL', 'OL', 'LI', 'A', 'DIV'])

export function sanitizeRichHtml(html) {
  if (typeof DOMParser === 'undefined') return ''
  const doc = new DOMParser().parseFromString(`<div>${html ?? ''}</div>`, 'text/html')
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        if (!ALLOWED_TAGS.has(child.tagName)) {
          const fragment = doc.createDocumentFragment()
          while (child.firstChild) fragment.appendChild(child.firstChild)
          child.replaceWith(fragment)
          walk(node)
          return
        }
        for (const attr of [...child.attributes]) {
          const keep = child.tagName === 'A' && attr.name === 'href' && /^(https?:|mailto:)/i.test(attr.value)
          if (!keep) child.removeAttribute(attr.name)
        }
        if (child.tagName === 'A' && child.hasAttribute('href')) {
          child.setAttribute('rel', 'noopener noreferrer')
          child.setAttribute('target', '_blank')
        }
        walk(child)
      } else if (child.nodeType !== Node.TEXT_NODE) {
        child.remove()
      }
    }
  }
  const root = doc.body.firstChild
  walk(root)
  return root.innerHTML
}
