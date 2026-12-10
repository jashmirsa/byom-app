import { renderMergeTags } from './guestlist'

const ENDPOINT = import.meta.env.VITE_GUESTLIST_EMAIL_ENDPOINT

// The pass is attached inline and referenced as cid:guest-pass, so it renders in mail clients that block data URLs.
export const PASS_CONTENT_ID = 'guest-pass'

export const isGuestlistEmailConnected = () => Boolean(ENDPOINT)

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function paragraphsToHtml(text) {
  return String(text ?? '')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p style="margin:0 0 14px;line-height:1.6;color:#d4d4d8;">${escapeHtml(block).replace(/\n/g, '<br>')}</p>`)
    .join('')
}

// Builds a dark, branded HTML email. Merge tags are filled per guest and every value is escaped.
export function buildGuestEmailHtml({ template, values, artistName }) {
  const heading = escapeHtml(renderMergeTags(template.headingText, values))
  const body = paragraphsToHtml(renderMergeTags(template.bodyMessage, values))
  const footer = paragraphsToHtml(renderMergeTags(template.footerNote, values))
  return `<!doctype html>
<html><body style="margin:0;padding:24px;background:#09090b;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#18181b;border:1px solid rgba(255,255,255,0.1);border-radius:16px;">
<tr><td style="padding:28px;">
<p style="margin:0 0 6px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#a1a1aa;">${escapeHtml(artistName)}</p>
<h1 style="margin:0 0 16px;font-size:22px;color:#ffffff;">${heading}</h1>
${body}
<img src="cid:${PASS_CONTENT_ID}" alt="Your guestlist pass" width="100%" style="display:block;max-width:504px;margin:18px 0;border-radius:12px;">
${footer}
</td></tr>
</table>
</body></html>`
}

export function buildGuestEmailText({ template, values }) {
  return [
    renderMergeTags(template.headingText, values),
    '',
    renderMergeTags(template.bodyMessage, values),
    '',
    renderMergeTags(template.footerNote, values),
  ].join('\n')
}

// Posts one guest email to the configured service, which attaches passPng (data URL) as cid:guest-pass.
export async function sendGuestlistEmail({ to, subject, html, text, passPng, passCode }) {
  if (!ENDPOINT) throw new Error('Guestlist email is not connected. Set VITE_GUESTLIST_EMAIL_ENDPOINT to enable sending.')
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to, subject, html, text, passPng, passCode, contentId: PASS_CONTENT_ID }),
  })
  if (!response.ok) throw new Error(`Email service responded with ${response.status}`)
}

// Opens a draft in the user's mail app. The draft cannot confirm delivery, so the caller does not mark the guest as sent.
export function buildGuestMailto({ to, subject, body }) {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
