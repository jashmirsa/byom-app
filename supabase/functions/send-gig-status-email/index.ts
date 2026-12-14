// Emails the guestlist guests and the promoter when a gig is cancelled or restored, and leaves an
// in-app note for the gig owner. Deploy with: supabase functions deploy send-gig-status-email
// Secrets: RESEND_API_KEY (emails are skipped when unset), GIG_NOTIFICATIONS_FROM_EMAIL (optional sender).
// TODO: swap Resend for another provider by replacing sendEmail(); the rest of the flow stays the same.
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const RESEND_URL = 'https://api.resend.com/emails'
const DEFAULT_SENDER = 'gigs@byom.co.za'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const ACTIONS = ['cancelled', 'restored']
const REASON_MAX_LENGTH = 500

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function formatGigDate(isoDate) {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-ZA', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function buildGuestMessage(action, gig, guestName, reason) {
  const when = formatGigDate(gig.gig_date)
  const headline = action === 'cancelled' ? 'has been cancelled' : 'is back on'
  const lines = [
    `Hi ${guestName || 'there'},`,
    `${gig.title} at ${gig.venue}, ${gig.city} on ${when} ${headline}.`,
  ]
  if (action === 'cancelled' && reason) lines.push(`Reason: ${reason}`)
  return {
    subject: `${gig.title} on ${when} ${headline}`,
    text: lines.join('\n\n'),
    html: lines
      .map((line) => `<p style="margin:0 0 12px;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;">${escapeHtml(line)}</p>`)
      .join(''),
  }
}

async function sendEmail(apiKey, sender, to, message) {
  const response = await fetch(RESEND_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: `B.Y.O.M Gigs <${sender}>`,
      to: [to],
      subject: message.subject,
      html: message.html,
      text: message.text,
    }),
  })
  return response.ok
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: CORS_HEADERS })
  if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed.' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceKey) return json({ ok: false, error: 'Function is not configured.' }, 500)

  // Verify the caller first, using their own token.
  const token = (request.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return json({ ok: false, error: 'Sign in to send gig updates.' }, 401)
  const anon = createClient(supabaseUrl, anonKey)
  const { data: userData, error: userError } = await anon.auth.getUser(token)
  if (userError || !userData?.user) return json({ ok: false, error: 'Sign in to send gig updates.' }, 401)
  const userId = userData.user.id

  let payload
  try {
    payload = await request.json()
  } catch {
    return json({ ok: false, error: 'Invalid request body.' }, 400)
  }
  const action = String(payload?.action ?? '')
  if (!ACTIONS.includes(action)) return json({ ok: false, error: 'Unknown gig action.' }, 400)
  const gigId = String(payload?.gigId ?? '').trim()
  if (!gigId) return json({ ok: false, error: 'Missing gig.' }, 400)
  const reason = String(payload?.reason ?? '').trim().slice(0, REASON_MAX_LENGTH)

  // Ownership is checked here with the service role, since the caller may be an admin acting on another owner's gig.
  const service = createClient(supabaseUrl, serviceKey)
  const { data: gig, error: gigError } = await service
    .from('gigs')
    .select('id, owner_id, title, venue, city, gig_date, status, details')
    .eq('id', gigId)
    .maybeSingle()
  if (gigError) return json({ ok: false, error: 'Could not load the gig.' }, 500)

  const { data: profile } = await service.from('profiles').select('role').eq('id', userId).maybeSingle()
  const isAdmin = profile?.role === 'admin'
  if (!gig || (gig.owner_id !== userId && !isAdmin)) return json({ ok: false, error: 'Gig not found.' }, 404)

  // Only send when the saved status matches the action, so a repeated request cannot re-announce a change.
  const isCancelled = gig.status === 'Cancelled'
  if ((action === 'cancelled') !== isCancelled) {
    return json({ ok: false, error: 'The gig status has changed. Refresh and try again.' }, 409)
  }

  const { data: guests, error: guestError } = await service
    .from('guestlist_entries')
    .select('guest_name, guest_email')
    .eq('gig_id', gig.id)
  if (guestError) return json({ ok: false, error: 'Could not load the guestlist.' }, 500)

  // Deduplicate by address; invalid addresses are skipped.
  const recipients = new Map()
  const addRecipient = (email, name) => {
    const address = String(email ?? '').trim()
    if (!EMAIL_PATTERN.test(address)) return
    const key = address.toLowerCase()
    if (!recipients.has(key)) recipients.set(key, { address, name: String(name ?? '').trim() })
  }
  for (const guest of guests ?? []) addRecipient(guest.guest_email, guest.guest_name)
  addRecipient(gig.details?.promoterEmail, gig.details?.promoterName)

  const apiKey = Deno.env.get('RESEND_API_KEY')
  const emailConfigured = Boolean(apiKey)
  let sent = 0
  if (apiKey && recipients.size > 0) {
    const sender = Deno.env.get('GIG_NOTIFICATIONS_FROM_EMAIL') || DEFAULT_SENDER
    const results = await Promise.allSettled(
      [...recipients.values()].map((recipient) =>
        sendEmail(apiKey, sender, recipient.address, buildGuestMessage(action, gig, recipient.name, reason)),
      ),
    )
    sent = results.filter((result) => result.status === 'fulfilled' && result.value).length
  }
  const failed = recipients.size - sent

  // In-app note for the owner, written with the service role.
  const verb = action === 'cancelled' ? 'Cancelled' : 'Restored'
  const emailNote = !emailConfigured
    ? ' Email is not configured, so nobody was emailed.'
    : recipients.size === 0
      ? ' No guest or promoter email is on file.'
      : ` ${sent} emailed${failed ? `, ${failed} failed` : ''}.`
  const { error: noticeError } = await service.from('notifications').insert({
    user_id: gig.owner_id,
    category: 'system',
    title: `${verb} gig: ${gig.title}`,
    body: `${gig.title} on ${formatGigDate(gig.gig_date)} is ${action}.${emailNote}`,
    payload: { category: 'Bookings', audience: 'owner', sender: 'B.Y.O.M', gigId: gig.id },
  })
  if (noticeError) console.error('Owner notification insert failed', noticeError)

  return json({ ok: true, recipients: recipients.size, sent, failed, emailConfigured })
})
