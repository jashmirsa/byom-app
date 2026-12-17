// TicketBro: returns order status and issued passes for the buyer return page.
// Requires the order's access token (issued at checkout). Returns 404 for any mismatch.
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

// "Phase 1 · VIP" for phased variations, plain tier name otherwise.
function tierLabel(tier: any): string {
  const name = tier?.name ?? 'Ticket'
  const phase = Array.isArray(tier?.ticketbro_ticket_phases) ? tier.ticketbro_ticket_phases[0] : tier?.ticketbro_ticket_phases
  return phase?.name ? `${phase.name} · ${name}` : name
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const body = await req.json().catch(() => null)
  const orderId = String(body?.orderId ?? '')
  const accessToken = String(body?.accessToken ?? '')
  if (!orderId || accessToken.length < 32) return json({ error: 'Order not found.' }, 404)

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

  const { data: order, error } = await admin
    .from('ticketbro_orders')
    .select('id, status, total_cents, access_token, ticketbro_events(title)')
    .eq('id', orderId)
    .maybeSingle()
  if (error) return json({ error: 'Could not load order.' }, 500)
  if (!order || !order.access_token || !safeEqual(order.access_token, accessToken)) {
    return json({ error: 'Order not found.' }, 404)
  }

  let tickets: { passPath: string; tierName: string; holderName: string; status: string }[] = []
  if (order.status === 'paid') {
    const { data: rows, error: ticketError } = await admin
      .from('ticketbro_issued_tickets')
      .select('qr_token, holder_name, status, created_at, id, ticketbro_tiers(name, ticketbro_ticket_phases(name))')
      .eq('order_id', order.id)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
    if (ticketError) return json({ error: 'Could not load tickets.' }, 500)
    tickets = (rows ?? []).map((row: any) => ({
      passPath: `/t/${row.qr_token}`,
      tierName: tierLabel(row.ticketbro_tiers),
      holderName: row.holder_name,
      status: row.status,
    }))
  }

  return json({
    orderId: order.id,
    status: order.status,
    eventTitle: (order as any).ticketbro_events?.title ?? '',
    totalCents: order.total_cents,
    tickets,
  })
})
