import { supabase } from '../supabase'
import { errorMessage } from '../persistRows'
import { uploadMediaFile } from '../storage'
import { normalizeLineupRole, PROMO_CODE_PATTERN } from './money'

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
  ticketDesign: row.ticket_design ?? {},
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
    ticketDesign: 'ticket_design',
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

const phaseFromRow = (row) => ({
  id: row.id,
  eventId: row.event_id,
  name: row.name ?? '',
  description: row.description ?? '',
  opensAt: row.opens_at,
  closesAt: row.closes_at,
  isHidden: row.is_hidden ?? false,
  isClosed: row.is_closed ?? false,
  sortOrder: row.sort_order ?? 0,
})

const phaseToRow = (phase) => ({
  name: phase.name,
  description: phase.description ?? '',
  opens_at: phase.opensAt ?? null,
  closes_at: phase.closesAt ?? null,
  is_hidden: phase.isHidden,
  is_closed: phase.isClosed,
  sort_order: phase.sortOrder,
})

// Embedded phase comes from the ticketbro_ticket_phases join in fetchTiers.
const tierFromRow = (row) => {
  const phase = row.ticketbro_ticket_phases ? phaseFromRow(row.ticketbro_ticket_phases) : null
  return {
    id: row.id,
    eventId: row.event_id,
    phaseId: row.phase_id ?? null,
    phase,
    name: row.name,
    displayName: phase ? `${phase.name} · ${row.name}` : row.name,
    description: row.description ?? '',
    priceCents: row.price_cents,
    quantityCap: row.quantity_cap,
    salesStart: row.sales_start,
    salesEnd: row.sales_end,
    color: row.color,
    isHidden: row.is_hidden,
    isClosed: row.is_closed,
    sortOrder: row.sort_order,
  }
}

// Optional keys (phaseId, description) are written only when present, so saves that omit them leave the phase untouched.
const tierToRow = (tier) => {
  const row = {
    name: tier.name,
    price_cents: tier.priceCents,
    quantity_cap: tier.quantityCap,
    sales_start: tier.salesStart,
    sales_end: tier.salesEnd,
    color: tier.color,
    is_hidden: tier.isHidden,
    is_closed: tier.isClosed,
    sort_order: tier.sortOrder,
  }
  if ('phaseId' in tier) row.phase_id = tier.phaseId ?? null
  if ('description' in tier) row.description = tier.description ?? ''
  return row
}

const promoFromRow = (row) => ({
  id: row.id,
  eventId: row.event_id,
  code: row.code,
  discountType: row.discount_type,
  discountValue: Number(row.discount_value),
  maxRedemptions: row.max_redemptions,
  redemptions: row.redemptions ?? 0,
  validFrom: row.valid_from,
  validUntil: row.valid_until,
  tierIds: row.tier_ids ?? [],
  isActive: row.is_active ?? true,
  minTickets: row.min_tickets ?? 1,
  perEmailLimit: row.per_email_limit,
  internalNote: row.internal_note ?? '',
  createdAt: row.created_at,
})

const promoToRow = (promo) => ({
  code: promo.code,
  discount_type: promo.discountType,
  discount_value: promo.discountValue,
  max_redemptions: promo.maxRedemptions,
  valid_from: promo.validFrom,
  valid_until: promo.validUntil,
  tier_ids: promo.tierIds ?? [],
  is_active: promo.isActive,
  min_tickets: promo.minTickets,
  per_email_limit: promo.perEmailLimit,
  internal_note: promo.internalNote ?? '',
})

const lineupFromRow = (row) => ({
  id: row.id,
  eventId: row.event_id,
  sourceProfileId: row.source_profile_id,
  stageName: row.stage_name,
  photoUrl: row.photo_url,
  role: normalizeLineupRole(row.role),
  genre: row.genre,
  setStart: row.set_start,
  setEnd: row.set_end,
  stage: row.stage,
  confirmation: row.confirmation,
  instagramUrl: row.instagram_url ?? '',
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
  instagram_url: card.instagramUrl ?? '',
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
  payoutBankName: row.payout_bank_name ?? '',
  payoutAccountNumber: row.payout_account_number ?? '',
  payoutBranchCode: row.payout_branch_code ?? '',
  commissionPaidCents: Number(row.commission_paid_cents ?? 0),
})

const affiliateToRow = (affiliate) => ({
  promoter_name: affiliate.promoterName,
  promoter_email: affiliate.promoterEmail,
  slug: affiliate.slug,
  commission_type: affiliate.commissionType,
  commission_value: affiliate.commissionValue,
  description: affiliate.description,
  is_active: affiliate.isActive,
  payout_bank_name: affiliate.payoutBankName,
  payout_account_number: affiliate.payoutAccountNumber,
  payout_branch_code: affiliate.payoutBranchCode,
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
    .select('*, ticketbro_ticket_phases(id, event_id, name, description, opens_at, closes_at, is_hidden, is_closed, sort_order)')
    .eq('event_id', eventId)
    .order('sort_order', { ascending: true })
  check(error)
  return (data ?? []).map(tierFromRow)
}

export async function fetchPhases(eventId) {
  const { data, error } = await supabase
    .from('ticketbro_ticket_phases')
    .select('*')
    .eq('event_id', eventId)
    .order('sort_order', { ascending: true })
  check(error)
  return (data ?? []).map(phaseFromRow)
}

export async function savePhase(eventId, phase) {
  if (phase.id) {
    const { data, error } = await supabase
      .from('ticketbro_ticket_phases')
      .update({ ...phaseToRow(phase), updated_at: new Date().toISOString() })
      .eq('id', phase.id)
      .select('*')
      .single()
    check(error)
    return phaseFromRow(data)
  }
  const { data, error } = await supabase
    .from('ticketbro_ticket_phases')
    .insert({ ...phaseToRow(phase), event_id: eventId })
    .select('*')
    .single()
  check(error)
  return phaseFromRow(data)
}

// Variations are removed by the caller first. Remaining tiers would be detached (phase_id set null) by the foreign key.
export async function deletePhase(phaseId) {
  const { error } = await supabase.from('ticketbro_ticket_phases').delete().eq('id', phaseId)
  check(error)
}

export async function savePhaseOrder(phases) {
  const results = await Promise.all(
    phases.map((phase, index) => supabase.from('ticketbro_ticket_phases').update({ sort_order: index }).eq('id', phase.id)),
  )
  results.forEach(({ error }) => check(error))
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
    .select('id, promoter_id, status, is_test, total_cents, subtotal_cents, discount_cents, fee_cents, promo_code_id, promo_code, buyer_name, buyer_email, created_at, paid_at, ticketbro_order_items(tier_id, quantity, unit_price_cents)')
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
    discountCents: Number(row.discount_cents ?? 0),
    feeCents: row.fee_cents ?? 0,
    promoCodeId: row.promo_code_id ?? null,
    promoCode: row.promo_code ?? '',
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
    feeCents: data.feeCents,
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
    feeCents: data.feeCents,
    totalCents: data.totalCents,
    tickets: (data.tickets ?? []).map((ticket) => ({
      qrToken: ticket.qrToken,
      tierName: ticket.tierName,
      holderName: ticket.holderName,
    })),
  }
}

// Promo codes ----------------------------------------------------------------

export async function fetchPromoCodes(eventId) {
  const { data, error } = await supabase
    .from('ticketbro_promo_codes')
    .select('*')
    .eq('event_id', eventId)
    .order('created_at', { ascending: false })
  check(error)
  return (data ?? []).map(promoFromRow)
}

// Codes are stored uppercase. Validation mirrors the database rules so the form fails early.
export async function savePromoCode(userId, eventId, promo) {
  const code = String(promo.code ?? '').trim().toUpperCase()
  if (!PROMO_CODE_PATTERN.test(code)) {
    throw new Error('Codes use 3-30 letters, numbers, hyphens or underscores.')
  }
  const row = { ...promoToRow({ ...promo, code }) }
  if (promo.id) {
    const { data, error } = await supabase.from('ticketbro_promo_codes').update(row).eq('id', promo.id).select('*').single()
    if (error?.code === '23505') throw new Error('That code is already used for this event.')
    check(error)
    return promoFromRow(data)
  }
  const { data, error } = await supabase
    .from('ticketbro_promo_codes')
    .insert({ ...row, event_id: eventId, user_id: userId })
    .select('*')
    .single()
  if (error?.code === '23505') throw new Error('That code is already used for this event.')
  check(error)
  return promoFromRow(data)
}

// Codes that already have orders are kept for reporting: deactivate them instead of deleting.
export async function deletePromoCode(promoId) {
  const { count, error: countError } = await supabase
    .from('ticketbro_orders')
    .select('id', { count: 'exact', head: true })
    .eq('promo_code_id', promoId)
  check(countError)
  if ((count ?? 0) > 0) throw new Error('This code has orders and cannot be deleted. Pause it instead.')
  const { error } = await supabase.from('ticketbro_promo_codes').delete().eq('id', promoId)
  check(error)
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

// Payouts & Banking ----------------------------------------------------------

// Amounts come from RPCs; the client only sends bank details and the pass-through toggle.
const PAYOUT_PROFILE_COLUMNS = {
  entityType: 'entity_type',
  accountHolderName: 'account_holder_name',
  idOrRegNumber: 'id_or_reg_number',
  bankName: 'bank_name',
  bankCode: 'bank_code',
  accountType: 'account_type',
  accountNumber: 'account_number',
  passGatewayFeeToBuyer: 'pass_gateway_fee_to_buyer',
}

const payoutProfileFromRow = (row) => ({
  entityType: row.entity_type,
  accountHolderName: row.account_holder_name ?? '',
  idOrRegNumber: row.id_or_reg_number ?? '',
  bankName: row.bank_name ?? '',
  bankCode: row.bank_code ?? '',
  accountType: row.account_type ?? 'cheque',
  accountNumber: row.account_number ?? '',
  verificationStatus: row.verification_status ?? 'unverified',
  paystackSubaccountCode: row.paystack_subaccount_code ?? '',
  passGatewayFeeToBuyer: row.pass_gateway_fee_to_buyer ?? true,
})

const payoutRequestFromRow = (row) => ({
  id: row.id,
  eventId: row.event_id,
  payoutType: row.payout_type,
  recipientName: row.recipient_name ?? '',
  recipientBankSummary: row.recipient_bank_summary ?? '',
  grossCents: Number(row.gross_cents ?? 0),
  promoterCommissionCents: Number(row.promoter_commission_cents ?? 0),
  netPayoutCents: Number(row.net_payout_cents ?? 0),
  status: row.status,
  reference: row.reference ?? '',
  requestedAt: row.requested_at,
  paidAt: row.paid_at,
})

export async function fetchPayoutProfile(userId) {
  const { data, error } = await supabase.from('ticketbro_payout_profiles').select('*').eq('user_id', userId).maybeSingle()
  check(error)
  return data ? payoutProfileFromRow(data) : null
}

export async function savePayoutProfile(userId, patch) {
  const row = { user_id: userId }
  for (const [key, column] of Object.entries(PAYOUT_PROFILE_COLUMNS)) {
    if (patch[key] !== undefined) row[column] = patch[key]
  }
  const { data, error } = await supabase
    .from('ticketbro_payout_profiles')
    .upsert(row, { onConflict: 'user_id' })
    .select('*')
    .single()
  check(error)
  return payoutProfileFromRow(data)
}

export async function fetchPayoutBalance(eventId = null) {
  const { data, error } = await supabase.rpc('ticketbro_payout_balance', { p_event_id: eventId })
  check(error)
  return Object.fromEntries(Object.entries(data ?? {}).map(([key, value]) => [key, Number(value)]))
}

export async function fetchPayoutRequests(eventId) {
  const { data, error } = await supabase
    .from('ticketbro_payout_requests')
    .select('*')
    .eq('event_id', eventId)
    .order('requested_at', { ascending: false })
  check(error)
  return (data ?? []).map(payoutRequestFromRow)
}

export async function requestFastPayout(eventId = null) {
  const { data, error } = await supabase.rpc('ticketbro_request_payout', { p_event_id: eventId })
  check(error)
  return { id: data.id, netPayoutCents: Number(data.netPayoutCents) }
}

// Promoter earnings from the RPC, merged with each link's stored payout bank details.
export async function fetchPromoterPayouts(eventId) {
  const [rpc, links] = await Promise.all([
    supabase.rpc('ticketbro_promoter_payouts', { p_event_id: eventId }),
    supabase.from('ticketbro_affiliates').select('id, payout_bank_name, payout_account_number, payout_branch_code').eq('event_id', eventId),
  ])
  check(rpc.error)
  check(links.error)
  const bankById = new Map((links.data ?? []).map((link) => [link.id, link]))
  return (rpc.data ?? []).map((row) => {
    const bank = bankById.get(row.affiliateId) ?? {}
    return {
      affiliateId: row.affiliateId,
      promoterName: row.promoterName,
      commissionType: row.commissionType,
      commissionValue: Number(row.commissionValue),
      tickets: Number(row.tickets),
      earnedCents: Number(row.earnedCents),
      paidCents: Number(row.paidCents),
      owedCents: Number(row.owedCents),
      bankName: bank.payout_bank_name ?? '',
      accountNumber: bank.payout_account_number ?? '',
      branchCode: bank.payout_branch_code ?? '',
    }
  })
}

export async function markPromoterPaid(affiliateId) {
  const { data, error } = await supabase.rpc('ticketbro_mark_promoter_paid', { p_affiliate_id: affiliateId })
  check(error)
  return { id: data.id, amountCents: Number(data.amountCents) }
}
