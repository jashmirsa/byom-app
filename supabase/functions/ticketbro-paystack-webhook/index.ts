// TicketBro: Paystack webhook. Verifies the HMAC-SHA512 signature, re-verifies charge.success with Paystack, then marks the order paid.
// Checkout currently writes orders as paid, so this path matters once pending-order checkout is enabled.
import { createClient } from 'npm:@supabase/supabase-js@2'

async function hmacSha512Hex(secret: string, body: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body))
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })

  const secret = Deno.env.get('PAYSTACK_SECRET_KEY')
  if (!secret) return new Response('Not configured', { status: 503 })

  const raw = await req.text()
  const expected = await hmacSha512Hex(secret, raw)
  if (!safeEqual(req.headers.get('x-paystack-signature') ?? '', expected)) {
    return new Response('Invalid signature', { status: 401 })
  }

  const event = JSON.parse(raw)
  if (event.event !== 'charge.success') return new Response('Ignored', { status: 200 })

  const reference = String(event.data?.reference ?? '')
  const verifyRes = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secret}` },
  })
  const verified = await verifyRes.json()
  if (!verified.status || verified.data?.status !== 'success') return new Response('Not verified', { status: 409 })

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const { data: order, error } = await admin
    .from('ticketbro_orders')
    .select('id, total_cents')
    .eq('payment_reference', reference)
    .maybeSingle()
  if (error || !order) return new Response('Order not found', { status: 404 })
  if (Number(verified.data.amount) !== order.total_cents) return new Response('Amount mismatch', { status: 409 })

  await admin.from('ticketbro_orders').update({ status: 'paid', paid_at: new Date().toISOString() }).eq('id', order.id)
  return new Response('OK', { status: 200 })
})
