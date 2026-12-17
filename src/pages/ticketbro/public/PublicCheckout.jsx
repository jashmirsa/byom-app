import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Download, Ticket, X } from 'lucide-react'
import { checkoutTickets, quoteTickets } from '../../../lib/ticketbro/data'
import { formatCents } from '../../../lib/ticketbro/money'
import { buildTicketsPdf } from '../../../lib/ticketbro/ticketPdf'
import { getPaymentProvider } from '../../../lib/ticketbro/payments'
import { createYocoCheckout } from '../../../lib/ticketbro/yoco'
import { BTN_PRIMARY, BTN_SECONDARY, ErrorNote, Field, INPUT } from '../components/TicketBroUi'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// Fully discounted orders have nothing to charge, so no payment provider is called.
const FREE_PROVIDER = { id: 'free' }

export default function PublicCheckout({ event, lines, quote, promoCode, ref, preview, onClose, onPurchased }) {
  const [buyer, setBuyer] = useState({ name: '', email: '', phone: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [qrImages, setQrImages] = useState({})
  const [pdfBusy, setPdfBusy] = useState(false)

  const items = lines.map((line) => ({ tierId: line.tier.id, quantity: line.quantity }))
  const subtotalCents = quote?.subtotalCents ?? lines.reduce((sum, line) => sum + line.tier.priceCents * line.quantity, 0)
  const discountCents = quote?.discountCents ?? 0
  const feeCents = quote?.feeCents ?? 0
  const totalCents = quote?.totalCents ?? subtotalCents
  const isFree = !!quote && quote.totalCents === 0

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !submitting && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, submitting])

  useEffect(() => {
    if (!result) return
    let cancelled = false
    Promise.all(
      result.tickets.map(async (ticket) => [ticket.qrToken, await QRCode.toDataURL(ticket.qrToken, { margin: 1, width: 240 })]),
    ).then((entries) => {
      if (!cancelled) setQrImages(Object.fromEntries(entries))
    })
    return () => {
      cancelled = true
    }
  }, [result])

  const update = (field) => (e) => setBuyer((current) => ({ ...current, [field]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!buyer.name.trim()) return setError('Please enter your full name.')
    if (!EMAIL_PATTERN.test(buyer.email.trim())) return setError('Please enter a valid email address.')
    if (lines.length === 0) return setError('Select at least one ticket.')

    setSubmitting(true)
    try {
      if (!preview) {
        // Live orders: the server prices the order, then either redirects to Yoco or fulfils a free order.
        const started = await createYocoCheckout({
          slug: event.slug,
          items,
          buyer: { name: buyer.name.trim(), email: buyer.email.trim(), phone: buyer.phone.trim() },
          promoCode,
          ref,
          origin: window.location.origin,
        })
        const returnPath = `/e/${event.slug}/order/${started.orderId}?token=${started.accessToken}`
        window.location.assign(started.provider === 'yoco' ? started.redirectUrl : returnPath)
        return
      }

      // Preview: re-quote server-side, then run the test checkout (no real charge, flagged as test).
      const quote = await quoteTickets({ slug: event.slug, items, promoCode })
      const provider = quote.totalCents === 0 ? FREE_PROVIDER : getPaymentProvider()
      const payment = quote.totalCents === 0
        ? { reference: `free_${crypto.randomUUID()}` }
        : await provider.charge({ amountCents: quote.totalCents })
      const order = await checkoutTickets({
        slug: event.slug,
        items,
        buyer: { name: buyer.name.trim(), email: buyer.email.trim(), phone: buyer.phone.trim() },
        promoCode,
        ref,
        paymentProvider: provider.id,
        paymentReference: payment.reference,
        preview,
      })
      setResult(order)
      onPurchased?.()
    } catch (err) {
      setError(err.message || 'Checkout failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const downloadPdf = async () => {
    setPdfBusy(true)
    try {
      await buildTicketsPdf({ eventTitle: result.eventTitle, tickets: result.tickets })
    } catch (err) {
      setError(err.message)
    } finally {
      setPdfBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md" role="presentation" onClick={submitting ? undefined : onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Checkout"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0D0D12]/95 shadow-[0_28px_90px_rgba(0,0,0,0.8)] backdrop-blur-2xl sm:max-w-lg"
      >
        <header className="flex items-center justify-between border-b border-white/[0.08] p-5">
          <div>
            <p className="text-xs text-[#8A8F98]">{event.title}</p>
            <h2 className="text-lg font-semibold text-white">{result ? 'Your tickets' : 'Checkout'}</h2>
          </div>
          <button type="button" onClick={onClose} disabled={submitting} aria-label="Close" className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-40">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {preview && (
          <p className="border-b border-white/[0.08] bg-violet-500/10 px-5 py-2.5 text-xs text-violet-200">
            Test checkout. No real charge is made and this order is flagged as a test.
          </p>
        )}

        {result ? (
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
            <p className="text-sm text-zinc-300">
              {result.tickets.length} pass{result.tickets.length === 1 ? '' : 'es'} confirmed. Show the QR code at the door.
            </p>
            <ul className="grid grid-cols-2 gap-3">
              {result.tickets.map((ticket) => (
                <li key={ticket.qrToken} className="space-y-2 rounded-xl border border-white/[0.08] bg-white p-3 text-center">
                  {qrImages[ticket.qrToken] ? <img src={qrImages[ticket.qrToken]} alt={`QR code for ${ticket.tierName}`} className="mx-auto h-32 w-32" /> : <div className="h-32 w-32 mx-auto" />}
                  <p className="text-xs font-medium text-zinc-900">{ticket.tierName}</p>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={downloadPdf} disabled={pdfBusy} className={`${BTN_PRIMARY} gap-2`}>
                <Download className="h-4 w-4" aria-hidden="true" />
                {pdfBusy ? 'Preparing PDF…' : 'Download PDF'}
              </button>
              <button type="button" onClick={onClose} className={BTN_SECONDARY}>Done</button>
            </div>
            {error && <ErrorNote>{error}</ErrorNote>}
          </div>
        ) : (
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
              <Field label="Full name">
                {(id) => <input id={id} className={INPUT} value={buyer.name} onChange={update('name')} autoComplete="name" required />}
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Email">
                  {(id) => <input id={id} className={INPUT} type="email" value={buyer.email} onChange={update('email')} autoComplete="email" required />}
                </Field>
                <Field label="Phone">
                  {(id) => <input id={id} className={INPUT} type="tel" value={buyer.phone} onChange={update('phone')} autoComplete="tel" />}
                </Field>
              </div>

              <div className="space-y-2 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                {lines.map((line) => (
                  <div key={line.tier.id} className="flex items-center justify-between gap-3 text-sm text-zinc-300">
                    <span className="flex items-center gap-2">
                      <Ticket className="h-3.5 w-3.5 shrink-0 text-white/90" aria-hidden="true" />
                      {line.quantity}× {line.tier.displayName ?? line.tier.name}
                    </span>
                    <span className="tabular-nums">{formatCents(line.tier.priceCents * line.quantity)}</span>
                  </div>
                ))}
                {discountCents > 0 && (
                  <>
                    <div className="flex items-center justify-between pt-2 text-sm text-zinc-400">
                      <span>Subtotal</span>
                      <span className="tabular-nums">{formatCents(subtotalCents)}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm text-emerald-300">
                      <span>Promo discount</span>
                      <span className="tabular-nums">−{formatCents(discountCents)}</span>
                    </div>
                  </>
                )}
                {feeCents > 0 && (
                  <div className="flex items-center justify-between text-sm text-zinc-400">
                    <span>Processing fee</span>
                    <span className="tabular-nums">{formatCents(feeCents)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-dashed border-white/[0.12] pt-2 text-base font-semibold text-white">
                  <span>Total</span>
                  <span className="tabular-nums">{formatCents(totalCents)}</span>
                </div>
              </div>
              {error && <ErrorNote>{error}</ErrorNote>}
            </div>
            <footer className="border-t border-white/[0.08] p-5">
              <button type="submit" disabled={submitting || lines.length === 0} className={`${BTN_PRIMARY} w-full`}>
                {submitting
                  ? 'Processing…'
                  : isFree
                    ? (preview ? 'Test claim free tickets' : 'Claim free tickets')
                    : `${preview ? 'Test pay' : 'Pay'} ${formatCents(totalCents)}`}
              </button>
            </footer>
          </form>
        )}
      </div>
    </div>
  )
}
