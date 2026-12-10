// Sends one guestlist pass email through Resend.
// Deploy with: supabase functions deploy send-guestlist-email
// Required secret: supabase secrets set RESEND_API_KEY=<key>
// Optional secret: GUESTLIST_FROM_EMAIL (defaults to guestlist@byom.co.za)
// SUPABASE_SERVICE_ROLE_KEY is provided automatically to Edge Functions. Recipients come from guestlist_entries only.
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const RESEND_URL = 'https://api.resend.com/emails'
const DEFAULT_SENDER = 'guestlist@byom.co.za'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// Recipient, guest name and pass code come from the guestlist_entries row, never from the request body.
const REQUIRED_FIELDS = ['guestEntryId', 'subject', 'passPngBase64', 'passPdfBase64']

type Payload = Record<string, string | number | undefined>

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
}

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function paragraphs(text: string, color: string) {
  return text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map(
      (block) =>
        `<p style="margin:0 0 14px;line-height:1.6;color:${color};">${escapeHtml(block).replace(/\n/g, '<br>')}</p>`,
    )
    .join('')
}

// Accepts either raw base64 or a full data URL and returns the raw base64 body.
function stripDataUrl(value: string) {
  return value.startsWith('data:') ? value.slice(value.indexOf(',') + 1) : value
}

// Strips characters that are unsafe in attachment file names.
function safeFileName(value: string) {
  return value.replace(/[\\/:*?"<>|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim()
}

function buildHtml(payload: Payload, artistName: string) {
  const heading = escapeHtml(payload.heading)
  const body = paragraphs(String(payload.body ?? ''), '#d4d4d8')
  const footer = paragraphs(String(payload.footer ?? ''), '#a1a1aa')
  return `<!doctype html>
<html><body style="margin:0;padding:24px;background:#09090b;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#18181b;border:1px solid rgba(255,255,255,0.1);border-radius:16px;">
<tr><td style="padding:28px;">
<p style="margin:0 0 6px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#a1a1aa;">${escapeHtml(artistName)}</p>
<h1 style="margin:0 0 16px;font-size:22px;color:#ffffff;">${heading}</h1>
${body}
<img src="cid:guest-pass" alt="Your guestlist pass" width="100%" style="display:block;max-width:504px;margin:18px 0;border-radius:12px;">
<p style="margin:0 0 14px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#a1a1aa;">Pass code <span style="font-family:Courier New,monospace;color:#ffffff;">${escapeHtml(payload.passCode)}</span></p>
${footer}
</td></tr>
</table>
</body></html>`
}

function buildText(payload: Payload) {
  return [payload.heading, '', payload.body, '', payload.footer, '', `Pass code: ${payload.passCode}`]
    .map((line) => String(line ?? ''))
    .join('\n')
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS })
  if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405)

  const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return json({ ok: false, error: 'Missing authorization token' }, 401)

  const supabase = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '')
  const { data: userData, error: authError } = await supabase.auth.getUser(token)
  if (authError || !userData.user) return json({ ok: false, error: 'Invalid or expired session' }, 401)

  let payload: Payload
  try {
    payload = await request.json()
  } catch {
    return json({ ok: false, error: 'Request body must be JSON' }, 400)
  }

  const missing = REQUIRED_FIELDS.filter((field) => !String(payload[field] ?? '').trim())
  if (missing.length) return json({ ok: false, error: `Missing required field(s): ${missing.join(', ')}` }, 400)

  // The service role bypasses RLS, so the ownership check below is what stops users reading other people's guests.
  const serviceClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '')
  const { data: entry, error: entryError } = await serviceClient
    .from('guestlist_entries')
    .select('id, user_id, guest_name, guest_email, pass_code')
    .eq('id', String(payload.guestEntryId))
    .maybeSingle()
  if (entryError) return json({ ok: false, error: 'Could not load the guest entry' }, 500)
  // Same response for missing and not-owned entries, so entry ids cannot be probed.
  if (!entry || entry.user_id !== userData.user.id) return json({ ok: false, error: 'Guest entry not found' }, 404)

  const recipient = String(entry.guest_email ?? '').trim()
  if (!EMAIL_PATTERN.test(recipient)) return json({ ok: false, error: 'This guest has no valid email address' }, 400)

  const guest: Payload = {
    ...payload,
    to: recipient,
    guestName: entry.guest_name,
    passCode: entry.pass_code,
  }

  const apiKey = Deno.env.get('RESEND_API_KEY')
  if (!apiKey) return json({ ok: false, error: 'RESEND_API_KEY is not configured' }, 500)

  const senderAddress = Deno.env.get('GUESTLIST_FROM_EMAIL') || DEFAULT_SENDER
  const artistName = String(payload.artistName ?? '').replace(/[<>"]/g, '').trim() || 'B.Y.O.M'
  const eventName = safeFileName(String(payload.eventName ?? '')) || 'Guestlist'
  const guestName = safeFileName(String(guest.guestName))

  const resendResponse = await fetch(RESEND_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: `${artistName} via B.Y.O.M <${senderAddress}>`,
      to: [guest.to],
      subject: payload.subject,
      html: buildHtml(guest, artistName),
      text: buildText(guest),
      attachments: [
        { filename: 'guest-pass.png', content: stripDataUrl(String(payload.passPngBase64)), content_id: 'guest-pass' },
        {
          filename: `${eventName}-Pass-${guestName}.pdf`,
          content: stripDataUrl(String(payload.passPdfBase64)),
        },
      ],
    }),
  })

  const result = await resendResponse.json().catch(() => ({}))
  if (!resendResponse.ok) {
    return json({ ok: false, error: result.message || `Resend responded with ${resendResponse.status}` }, 502)
  }
  return json({ ok: true, id: result.id })
})
