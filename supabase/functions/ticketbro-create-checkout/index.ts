// TicketBro: creates a pending order with server-side totals, then starts a Yoco online checkout.
// Free orders (total 0) are fulfilled immediately without calling Yoco.
// Secrets: YOCO_SECRET_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, TICKETBRO_APP_ORIGIN (optional, falls back to the request origin).
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function randomHex(bytes: number) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const yocoKey = Deno.env.get('YOCO_SECRET_KEY')
  if (!yocoKey) return json({ error: 'Card payments are not configured yet.' }, 503)

  const body = await req.json().catch(() => null)
  const slug = String(body?.slug ?? '').trim().toLowerCase()
  const items = Array.isArray(body?.items) ? body.items : []
  const buyerName = String(body?.buyer?.name ?? '').trim()
  const buyerEmail = String(body?.buyer?.email ?? '').trim()
  const buyerPhone = String(body?.buyer?.phone ?? '').trim()
  const promoCode = String(body?.promoCode ?? '').trim()
  const ref = String(body?.ref ?? '').trim()

  if (!slug || items.length === 0) return json({ error: 'Choose at least one ticket.' }, 422)
  if (!buyerName || !EMAIL.test(buyerEmail)) return json({ error: 'Enter the buyer name and a valid email address.' }, 422)

  const appOrigin = (Deno.env.get('TICKETBRO_APP_ORIGIN') ?? String(body?.origin ?? '')).replace(/\/$/, '')
  if (!/^https?:\/\//.test(appOrigin)) return json({ error: 'App origin is not configured.' }, 503)

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const accessToken = randomHex(32)

  const { data: pending, error: pendingError } = await admin.rpc('ticketbro_create_pending_order', {
    p_slug: slug,
    p_items: items.map((item: { tierId: string; quantity: number }) => ({ tier_id: item.tierId, quantity: item.quantity })),
    p_buyer_name: buyerName,
    p_buyer_email: buyerEmail,
    p_buyer_phone: buyerPhone,
    p_promo_code: promoCode,
    p_ref: ref,
    p_payment_provider: 'yoco',
    p_access_token: accessToken,
  })
  if (pendingError) return json({ error: pendingError.message }, 422)

  const orderId = String(pending.orderId)
  const totalCents = Number(pending.totalCents)

  if (totalCents === 0) {
    const { error: freeError } = await admin.rpc('ticketbro_mark_order_paid', {
      p_order_id: orderId,
      p_payment_provider: 'free',
      p_provider_reference: null,
      p_webhook_event_id: null,
      p_amount_cents: 0,
      p_currency: 'ZAR',
    })
    if (freeError) return json({ error: 'Could not issue your tickets. Please try again.' }, 500)
    return json({ provider: 'free', orderId, accessToken })
  }

  const { data: lines } = await admin
    .from('ticketbro_order_items')
    .select('quantity, ticketbro_tiers(name, ticketbro_ticket_phases(name))')
    .eq('order_id', orderId)
  const summary = (lines ?? [])
    .map((line: any) => {
      const tier = line.ticketbro_tiers
      const phase = Array.isArray(tier?.ticketbro_ticket_phases) ? tier.ticketbro_ticket_phases[0] : tier?.ticketbro_ticket_phases
      const label = phase?.name ? `${phase.name} · ${tier?.name ?? 'Ticket'}` : (tier?.name ?? 'Ticket')
      return `${line.quantity}× ${label}`
    })
    .join(', ')
    .slice(0, 480)

  const returnUrl = `${appOrigin}/e/${slug}/order/${orderId}?token=${accessToken}`
  const res = await fetch('https://payments.yoco.com/api/checkouts', {
    method: 'POST',
    headers: { Authorization: `Bearer ${yocoKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      amount: totalCents,
      currency: 'ZAR',
      successUrl: returnUrl,
      cancelUrl: `${returnUrl}&result=cancelled`,
      failureUrl: `${returnUrl}&result=failed`,
      metadata: { orderId, eventSlug: slug, accessToken, summary },
    }),
  })
  const checkout = await res.json().catch(() => null)
  if (!res.ok || !checkout?.id || !checkout?.redirectUrl) {
    return json({ error: 'Could not start card payment. Please try again.' }, 502)
  }

  const { error: saveError } = await admin
    .from('ticketbro_orders')
    .update({ provider_reference: String(checkout.id), payment_provider: 'yoco' })
    .eq('id', orderId)
  if (saveError) return json({ error: 'Could not start card payment. Please try again.' }, 500)

  return json({ provider: 'yoco', orderId, accessToken, redirectUrl: checkout.redirectUrl })
})
