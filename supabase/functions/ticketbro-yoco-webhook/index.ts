// TicketBro: Yoco webhook. Verifies the Svix-style signature (webhook-id / webhook-timestamp / webhook-signature)
// with YOCO_WEBHOOK_SECRET, then marks the pending order paid and issues its tickets.
// Deploy with --no-verify-jwt. Field names (metadata.orderId, amount, currency) are unverified against Yoco's docs.
import { createClient } from 'npm:@supabase/supabase-js@2'

const TOLERANCE_SECONDS = 5 * 60

function base64ToBytes(value: string) {
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0))
}

function bytesToBase64(bytes: ArrayBuffer) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function verifySignature(secret: string, id: string, timestamp: string, signatureHeader: string, body: string) {
  const ts = Number(timestamp)
  if (!id || !Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > TOLERANCE_SECONDS) return false

  const keyBytes = base64ToBytes(secret.replace(/^whsec_/, ''))
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const signed = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${timestamp}.${body}`))
  const expected = bytesToBase64(signed)

  // Header may carry several space-separated "v1,<signature>" entries (key rotation).
  return signatureHeader.split(' ').some((entry) => {
    const [version, value] = entry.split(',')
    return version === 'v1' && !!value && safeEqual(value, expected)
  })
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })

  const secret = Deno.env.get('YOCO_WEBHOOK_SECRET')
  if (!secret) return new Response('Not configured', { status: 503 })

  const raw = await req.text()
  const webhookId = req.headers.get('webhook-id') ?? ''
  const valid = await verifySignature(
    secret,
    webhookId,
    req.headers.get('webhook-timestamp') ?? '',
    req.headers.get('webhook-signature') ?? '',
    raw,
  ).catch(() => false)
  if (!valid) return new Response('Invalid signature', { status: 401 })

  let event: any
  try {
    event = JSON.parse(raw)
  } catch {
    return new Response('Bad payload', { status: 400 })
  }
  if (event?.type !== 'payment.succeeded') return new Response('Ignored', { status: 200 })

  const payload = event.payload ?? {}
  const orderId = String(payload.metadata?.orderId ?? '')
  if (!orderId) return new Response('Ignored', { status: 200 })

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

  const { data: duplicate } = await admin.from('ticketbro_orders').select('id').eq('webhook_event_id', webhookId).maybeSingle()
  if (duplicate) return new Response('Duplicate', { status: 200 })

  const { data: order, error } = await admin
    .from('ticketbro_orders')
    .select('id, status, total_cents, currency, provider_reference')
    .eq('id', orderId)
    .maybeSingle()
  if (error) return new Response('Lookup failed', { status: 500 })
  if (!order) return new Response('Order not found', { status: 200 })
  if (order.status === 'paid') return new Response('Already paid', { status: 200 })

  if (payload.currency !== order.currency || Number(payload.amount) !== order.total_cents) {
    return new Response('Amount mismatch', { status: 409 })
  }

  const { error: payError } = await admin.rpc('ticketbro_mark_order_paid', {
    p_order_id: order.id,
    p_payment_provider: 'yoco',
    p_provider_reference: order.provider_reference,
    p_webhook_event_id: webhookId,
    p_amount_cents: Number(payload.amount),
    p_currency: payload.currency,
  })
  if (payError) return new Response('Could not fulfil order', { status: 500 })

  return new Response('OK', { status: 200 })
})
