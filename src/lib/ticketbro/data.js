import { supabase } from '../supabase'
import { errorMessage } from '../persistRows'
import { uploadMediaFile } from '../storage'

function check(error) {
  if (error) throw new Error(errorMessage(error))
}

const eventFromRow = (row) => ({
  id: row.id,
  userId: row.user_id,
  title: row.title ?? '',
  slug: row.slug,
  websiteUrl: row.website_url ?? '',
  posterUrl: row.poster_url ?? '',
  galleryUrls: row.gallery_urls ?? [],
  descriptionHtml: row.description_html ?? '',
  startsAt: row.starts_at,
  endsAt: row.ends_at,
  isPrivate: row.is_private,
  isPublished: row.is_published,
  eventMode: row.event_mode,
  venueName: row.venue_name ?? '',
  venueAddress: row.venue_address ?? '',
  venueLat: row.venue_lat,
  venueLng: row.venue_lng,
  organizerLogoUrl: row.organizer_logo_url ?? '',
  venueLogoUrl: row.venue_logo_url ?? '',
  organizerLogoInvert: row.organizer_logo_invert ?? false,
  venueLogoInvert: row.venue_logo_invert ?? false,
  organizerLogoScale: Number(row.organizer_logo_scale ?? 1),
  venueLogoScale: Number(row.venue_logo_scale ?? 1),
  coverPhotoUrl: row.cover_photo_url ?? '',

  ageRestriction: row.age_restriction ?? '',
  sponsors: row.sponsors ?? [],
  showLocation: row.show_location,
  feeMode: row.fee_mode,
  donationsEnabled: row.donations_enabled,
  donationPresetsCents: row.donation_presets_cents ?? [],
  metaPixelId: row.meta_pixel_id,
  splitPaymentsEnabled: row.split_payments_enabled,
  seatingEnabled: row.seating_enabled,
  waitlistEnabled: row.waitlist_enabled,
})

const eventToRow = (patch) => {
  const map = {
    title: 'title',
    slug: 'slug',
    websiteUrl: 'website_url',
    posterUrl: 'poster_url',
    galleryUrls: 'gallery_urls',
    descriptionHtml: 'description_html',
    startsAt: 'starts_at',
    endsAt: 'ends_at',
    isPrivate: 'is_private',
    isPublished: 'is_published',
    eventMode: 'event_mode',
    venueName: 'venue_name',
    venueAddress: 'venue_address',
    venueLat: 'venue_lat',
    venueLng: 'venue_lng',
    organizerLogoUrl: 'organizer_logo_url',
    venueLogoUrl: 'venue_logo_url',
    organizerLogoInvert: 'organizer_logo_invert',
    venueLogoInvert: 'venue_logo_invert',
    organizerLogoScale: 'organizer_logo_scale',
    venueLogoScale: 'venue_logo_scale',
    coverPhotoUrl: 'cover_photo_url',
    socialLinks: 'social_links',
    ageRestriction: 'age_restriction',
    sponsors: 'sponsors',
    showLocation: 'show_location',
    feeMode: 'fee_mode',
    donationsEnabled: 'donations_enabled',
    donationPresetsCents: 'donation_presets_cents',
    metaPixelId: 'meta_pixel_id',
    splitPaymentsEnabled: 'split_payments_enabled',
    seatingEnabled: 'seating_enabled',
    waitlistEnabled: 'waitlist_enabled',
  }
  const row = {}
  for (const [key, value] of Object.entries(patch)) {
    if (map[key]) row[map[key]] = value
  }
  return row
}

const tierFromRow = (row) => ({
  id: row.id,
  eventId: row.event_id,
  name: row.name,
  priceCents: row.price_cents,
  quantityCap: row.quantity_cap,
  salesStart: row.sales_start,
  salesEnd: row.sales_end,
  color: row.color,
  isHidden: row.is_hidden,
  isClosed: row.is_closed,
  sortOrder: row.sort_order,
})

const tierToRow = (tier) => ({
  name: tier.name,
  price_cents: tier.priceCents,
  quantity_cap: tier.quantityCap,
  sales_start: tier.salesStart,
  sales_end: tier.salesEnd,
  color: tier.color,
  is_hidden: tier.isHidden,
  is_closed: tier.isClosed,
  sort_order: tier.sortOrder,
})

const lineupFromRow = (row) => ({
  id: row.id,
  eventId: row.event_id,
  sourceProfileId: row.source_profile_id,
  stageName: row.stage_name,
  photoUrl: row.photo_url,
  role: row.role,
  genre: row.genre,
  setStart: row.set_start,
  setEnd: row.set_end,
  stage: row.stage,
  confirmation: row.confirmation,
  socialLinks: row.social_links ?? [],
  sortOrder: row.sort_order,
  linkedUsername: row.profile?.username ?? '',
  linkedBio: row.profile?.bio ?? '',
})

const lineupToRow = (card) => ({
  source_profile_id: card.sourceProfileId ?? null,
  stage_name: card.stageName,
  photo_url: card.photoUrl,
  role: card.role,
  genre: card.genre,
  set_start: card.setStart,
  set_end: card.setEnd,
  stage: card.stage,
  confirmation: card.confirmation,
  social_links: card.socialLinks,
  sort_order: card.sortOrder,
})

const affiliateFromRow = (row) => ({
  id: row.id,
  eventId: row.event_id,
  promoterName: row.promoter_name,
  promoterEmail: row.promoter_email,
  slug: row.slug,
  commissionType: row.commission_type,
  commissionValue: row.commission_value,
  description: row.description,
  isActive: row.is_active,
  createdAt: row.created_at,
})

const affiliateToRow = (affiliate) => ({
  promoter_name: affiliate.promoterName,
  promoter_email: affiliate.promoterEmail,
  slug: affiliate.slug,
  commission_type: affiliate.commissionType,
  commission_value: affiliate.commissionValue,
  description: affiliate.description,
  is_active: affiliate.isActive,
})

// Events -----------------------------------------------------------------

export async function fetchEvents(userId) {
  const { data, error } = await supabase
    .from('ticketbro_events')
    .select('*')
    .eq('user_id', userId)
    .order('starts_at', { ascending: true, nullsFirst: false })
  check(error)
  return (data ?? []).map(eventFromRow)
}

export async function fetchEvent(eventId) {
  const { data, error } = await supabase.from('ticketbro_events').select('*').eq('id', eventId).maybeSingle()
  check(error)
  return data ? eventFromRow(data) : null
}

// RLS decides visibility: anonymous visitors only see published events, owners see their own drafts.
export async function fetchPublicEvent(slug) {
  const { data, error } = await supabase.from('ticketbro_events').select('*').eq('slug', slug).maybeSingle()
  check(error)
  return data ? eventFromRow(data) : null
}

export async function isSlugAvailable(slug, eventId) {
  const { data, error } = await supabase.rpc('ticketbro_slug_available', { p_slug: slug, p_event_id: eventId ?? null })
  check(error)
  return data === true
}

export async function createEvent(userId, { title, slug }) {
  const { data, error } = await supabase
    .from('ticketbro_events')
    .insert({ user_id: userId, title, slug })
    .select('*')
    .single()
  if (error?.code === '23505') throw new Error('That event URL is already taken. Try a different custom URL slug.')
  check(error)
  return eventFromRow(data)
}

export async function updateEvent(eventId, patch) {
  const row = { ...eventToRow(patch), updated_at: new Date().toISOString() }
  const { data, error } = await supabase.from('ticketbro_events').update(row).eq('id', eventId).select('*').single()
  if (error?.code === '23505') throw new Error('That event URL is already taken. Try a different custom URL slug.')
  check(error)
  return eventFromRow(data)
}

export async function deleteEvent(eventId) {
  const { error } = await supabase.from('ticketbro_events').delete().eq('id', eventId)
  check(error)
}

// Uploads an image to the shared media bucket. Returns the public URL.
export async function uploadEventImage(userId, eventId, file, label) {
  const path = `ticketbro/${userId}/${eventId}/${label}-${Date.now()}`
  return uploadMediaFile(file, path, { maxDimension: 1600 })
}

// Tiers --------------------------------------------------------------------

export async function fetchTiers(eventId) {
  const { data, error } = await supabase
    .from('ticketbro_tiers')
    .select('*')
    .eq('event_id', eventId)
    .order('sort_order', { ascending: true })
  check(error)
  return (data ?? []).map(tierFromRow)
}

export async function saveTier(userId, eventId, tier) {
  if (tier.id) {
    const { data, error } = await supabase.from('ticketbro_tiers').update(tierToRow(tier)).eq('id', tier.id).select('*').single()
    check(error)
    return tierFromRow(data)
  }
  const { data, error } = await supabase
    .from('ticketbro_tiers')
    .insert({ ...tierToRow(tier), event_id: eventId, user_id: userId })
    .select('*')
    .single()
  check(error)
  return tierFromRow(data)
}

export async function deleteTier(tierId) {
  const { error } = await supabase.from('ticketbro_tiers').delete().eq('id', tierId)
  check(error)
}

export async function saveTierOrder(tiers) {
  const results = await Promise.all(
    tiers.map((tier, index) => supabase.from('ticketbro_tiers').update({ sort_order: index }).eq('id', tier.id)),
  )
  results.forEach(({ error }) => check(error))
}

// Public-safe sold counts (no ticket details), readable by anonymous visitors on published events.
export async function fetchPublicSoldCounts(slug) {
  const { data, error } = await supabase.rpc('ticketbro_tier_sold_counts', { p_slug: slug })
  check(error)
  return Object.fromEntries((data ?? []).map((row) => [row.tier_id, Number(row.sold)]))
}

// Sold count per tier: one issued pass per sold ticket, including comps. Voided passes are excluded.
export async function fetchSoldCounts(eventId) {
  const { data, error } = await supabase
    .from('ticketbro_issued_tickets')
    .select('tier_id')
    .eq('event_id', eventId)
    .eq('status', 'valid')
  check(error)
  const counts = {}
  for (const row of data ?? []) {
    if (row.tier_id) counts[row.tier_id] = (counts[row.tier_id] ?? 0) + 1
  }
  return counts
}

// Orders --------------------------------------------------------------------

export async function fetchOrders(eventId) {
  const { data, error } = await supabase
    .from('ticketbro_orders')
    .select('id, promoter_id, status, is_test, total_cents, subtotal_cents, buyer_name, buyer_email, created_at, paid_at, ticketbro_order_items(tier_id, quantity, unit_price_cents)')
    .eq('event_id', eventId)
    .order('created_at', { ascending: false })
  check(error)
  return (data ?? []).map((row) => ({
    id: row.id,
    promoterId: row.promoter_id,
    status: row.status,
    isTest: row.is_test,
    totalCents: row.total_cents,
    subtotalCents: row.subtotal_cents,
    buyerName: row.buyer_name,
    buyerEmail: row.buyer_email,
    createdAt: row.created_at,
    paidAt: row.paid_at,
    items: (row.ticketbro_order_items ?? []).map((item) => ({
      tierId: item.tier_id,
      quantity: item.quantity,
      unitPriceCents: item.unit_price_cents,
    })),
  }))
}

// Server-side price quote: validates sale windows, stock and promo code, and returns the post-discount total.
// Read-only, so it is safe to call before any payment is taken.
export async function quoteTickets({ slug, items, promoCode }) {
  const { data, error } = await supabase.rpc('ticketbro_quote', {
    p_slug: slug,
    p_items: items.map((item) => ({ tier_id: item.tierId, quantity: item.quantity })),
    p_promo_code: promoCode ?? '',
  })
  check(error)
  return {
    subtotalCents: data.subtotalCents,
    discountCents: data.discountCents,
    totalCents: data.totalCents,
  }
}

// Creates a paid order, its issued QR tickets and the affiliate attribution in one database transaction.
export async function checkoutTickets({ slug, items, buyer, promoCode, ref, paymentProvider, paymentReference, preview }) {
  const { data, error } = await supabase.rpc('ticketbro_checkout', {
    p_slug: slug,
    p_items: items.map((item) => ({ tier_id: item.tierId, quantity: item.quantity })),
    p_buyer_name: buyer.name,
    p_buyer_email: buyer.email,
    p_buyer_phone: buyer.phone ?? '',
    p_promo_code: promoCode ?? '',
    p_ref: ref ?? '',
    p_payment_provider: paymentProvider,
    p_payment_reference: paymentReference,
    p_preview: !!preview,
  })
  check(error)
  return {
    orderId: data.orderId,
    eventTitle: data.eventTitle,
    isTest: data.isTest,
    subtotalCents: data.subtotalCents,
    discountCents: data.discountCents,
    totalCents: data.totalCents,
    tickets: (data.tickets ?? []).map((ticket) => ({
      qrToken: ticket.qrToken,
      tierName: ticket.tierName,
      holderName: ticket.holderName,
    })),
  }
}

// Deletes preview orders and their tickets, and releases the promo redemptions they used.
export async function clearTestOrders(eventId) {
  const { data, error } = await supabase.rpc('ticketbro_clear_test_orders', { p_event_id: eventId })
  check(error)
  return data ?? 0
}

// Lineup --------------------------------------------------------------------

export async function fetchLineup(eventId) {
  const { data, error } = await supabase
    .from('ticketbro_lineup_cards')
    .select('*, profile:profiles!source_profile_id(username, bio)')
    .eq('event_id', eventId)
    .order('sort_order', { ascending: true })
  check(error)
  return (data ?? []).map(lineupFromRow)
}

export async function saveLineupCard(userId, eventId, card) {
  if (card.id) {
    const { data, error } = await supabase
      .from('ticketbro_lineup_cards')
      .update(lineupToRow(card))
      .eq('id', card.id)
      .select('*')
      .single()
    check(error)
    return lineupFromRow(data)
  }
  const { data, error } = await supabase
    .from('ticketbro_lineup_cards')
    .insert({ ...lineupToRow(card), event_id: eventId, user_id: userId })
    .select('*')
    .single()
  check(error)
  return lineupFromRow(data)
}

export async function deleteLineupCard(cardId) {
  const { error } = await supabase.from('ticketbro_lineup_cards').delete().eq('id', cardId)
  check(error)
}

export async function saveLineupOrder(cards) {
  const results = await Promise.all(
    cards.map((card, index) => supabase.from('ticketbro_lineup_cards').update({ sort_order: index }).eq('id', card.id)),
  )
  results.forEach(({ error }) => check(error))
}

// Affiliates ------------------------------------------------------------------

export async function fetchAffiliates(eventId) {
  const { data, error } = await supabase
    .from('ticketbro_affiliates')
    .select('*')
    .eq('event_id', eventId)
    .order('created_at', { ascending: true })
  check(error)
  return (data ?? []).map(affiliateFromRow)
}

export async function saveAffiliate(userId, eventId, affiliate) {
  if (affiliate.id) {
    const { data, error } = await supabase
      .from('ticketbro_affiliates')
      .update(affiliateToRow(affiliate))
      .eq('id', affiliate.id)
      .select('*')
      .single()
    if (error?.code === '23505') throw new Error('That promoter link slug is already used for this event.')
    check(error)
    return affiliateFromRow(data)
  }
  const { data, error } = await supabase
    .from('ticketbro_affiliates')
    .insert({ ...affiliateToRow(affiliate), event_id: eventId, user_id: userId })
    .select('*')
    .single()
  if (error?.code === '23505') throw new Error('That promoter link slug is already used for this event.')
  check(error)
  return affiliateFromRow(data)
}

export async function deleteAffiliate(affiliateId) {
  const { error } = await supabase.from('ticketbro_affiliates').delete().eq('id', affiliateId)
  check(error)
}
