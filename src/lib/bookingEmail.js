// Sends booking enquiries through public/send-booking.php, hosted on the same origin as the app.
const ENDPOINT = '/send-booking.php'

export async function sendBookingEmail({ inquiry, recipient, artistName = '' }) {
  if (!recipient) return { delivered: false }

  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      recipientEmail: recipient,
      artistName,
      senderName: inquiry.clientName ?? '',
      senderEmail: inquiry.email ?? '',
      senderPhone: inquiry.phone ?? '',
      eventName: inquiry.eventName ?? '',
      venue: inquiry.venue ?? '',
      city: inquiry.city ?? '',
      eventDate: inquiry.eventDate ?? '',
      budget: inquiry.budget ? `${inquiry.currency ?? 'ZAR'} ${inquiry.budget}` : '',
      message: inquiry.message ?? '',
    }),
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.ok) throw new Error(data.error || `Booking email failed (${response.status})`)
  return { delivered: true }
}
