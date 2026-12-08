// Set VITE_PROMO_EMAIL_ENDPOINT to a Supabase Edge Function, Resend, or Formspree URL to send for real.
// Without it, the Broadcast Hub falls back to a BCC mailto draft the admin sends from their mail client.
const ENDPOINT = import.meta.env.VITE_PROMO_EMAIL_ENDPOINT

export const isPromoEmailConnected = () => Boolean(ENDPOINT)

export async function sendPromoEmail({ recipients, subject, body, ctaLink }) {
  if (!ENDPOINT) return { delivered: false }

  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bcc: recipients, subject, text: body, ctaLink }),
  })
  if (!response.ok) throw new Error(`Promo email failed (${response.status})`)
  return { delivered: true }
}

export function buildBccMailto({ recipients, subject, body }) {
  return `mailto:?bcc=${encodeURIComponent(recipients.join(','))}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
