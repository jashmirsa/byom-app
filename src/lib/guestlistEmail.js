import { supabase, SUPABASE_ANON_KEY, SUPABASE_URL } from './supabase'
import { buildMergeValues, renderMergeTags } from './guestlist'

// Optional override. When unset, emails go through the send-guestlist-email Supabase Edge Function.
const ENDPOINT = import.meta.env.VITE_GUESTLIST_EMAIL_ENDPOINT

export const GUESTLIST_SENDER = 'guestlist@byom.co.za'

export const isGuestlistEmailConnected = () => Boolean(ENDPOINT || (SUPABASE_URL && SUPABASE_ANON_KEY))

// Reads the Edge Function's JSON error body ({ ok: false, error }) from a failed response, if there is one.
async function readErrorBody(response) {
  if (typeof response?.text !== 'function') return null
  try {
    const body = JSON.parse(await response.text())
    return typeof body?.error === 'string' && body.error ? body.error : null
  } catch {
    return null
  }
}

// Supabase returns the function's JSON error in the response body, which the generic invoke error hides.
async function readInvokeError(error) {
  return (await readErrorBody(error.context)) || error.message || 'Email could not be sent.'
}

// Resolves only after the email service confirms delivery. Callers mark guests Sent based on this result.
export async function sendGuestlistEmail(payload) {
  if (ENDPOINT) {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!response.ok) {
      const message = (await readErrorBody(response)) || `Email service responded with ${response.status}`
      console.error('[guestlist email] custom endpoint failed', response.status, message)
      throw new Error(message)
    }
    return response.json().catch(() => ({ ok: true }))
  }

  const { data, error } = await supabase.functions.invoke('send-guestlist-email', { body: payload })
  if (error) {
    const message = await readInvokeError(error)
    console.error('[guestlist email] send-guestlist-email failed', message, error)
    throw new Error(message)
  }
  if (!data?.ok) {
    const message = data?.error || 'Email service did not confirm delivery.'
    console.error('[guestlist email] send-guestlist-email did not confirm delivery', message, data)
    throw new Error(message)
  }
  return data
}

// Renders the template for one guest and sends it with the pass PNG (inline) and PDF (attached).
// The function looks up the recipient from the guest entry, so no address is sent from the browser.
export function sendGuestPassEmail({ entry, template, event, artistName, pass }) {
  const values = buildMergeValues(entry, event)
  return sendGuestlistEmail({
    guestEntryId: entry.id,
    guestName: entry.guestName,
    subject: renderMergeTags(template.subjectLine, values),
    heading: renderMergeTags(template.headingText, values),
    body: renderMergeTags(template.bodyMessage, values),
    footer: renderMergeTags(template.footerNote, values),
    artistName,
    eventName: event.title,
    venue: event.venue,
    date: values.date,
    setTime: event.timeRange,
    passCode: entry.passCode,
    passPngBase64: pass.pngBase64,
    passPdfBase64: pass.pdfBase64,
  })
}
