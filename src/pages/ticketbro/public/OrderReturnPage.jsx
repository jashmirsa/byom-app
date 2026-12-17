import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Ticket } from 'lucide-react'
import { fetchOrderStatus } from '../../../lib/ticketbro/yoco'
import { formatCents } from '../../../lib/ticketbro/money'
import { BTN_PRIMARY, ErrorNote, PANEL } from '../components/TicketBroUi'

const POLL_MS = 2000
const FINAL_STATUSES = ['paid', 'failed', 'refunded']

// Buyer lands here after Yoco redirects back. Polls until the webhook has issued the tickets.
export default function OrderReturnPage() {
  const { slug, orderId } = useParams()
  const [searchParams] = useSearchParams()
  const accessToken = searchParams.get('token') ?? ''
  const returnedWith = searchParams.get('result') // 'cancelled' | 'failed' | null on success
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!accessToken) {
      setError('This order link is incomplete.')
      return
    }
    let stopped = false
    let timer

    const poll = async () => {
      try {
        const next = await fetchOrderStatus({ orderId, accessToken })
        if (stopped) return
        setOrder(next)
        if (FINAL_STATUSES.includes(next.status)) return
        // After a cancel or failure redirect, an unpaid order will not complete, so stop and offer a retry.
        if (returnedWith && next.status === 'pending') return
      } catch (err) {
        if (!stopped) setError(err.message)
        return
      }
      timer = setTimeout(poll, POLL_MS)
    }

    poll()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [orderId, accessToken, returnedWith])

  const retryHref = `/e/${slug}`
  const isPaid = order?.status === 'paid'
  const needsRetry = !isPaid && (order?.status === 'failed' || (!!returnedWith && order?.status === 'pending'))

  return (
    <main className="min-h-screen bg-[#070709] px-4 py-16 text-white">
      <div className={`${PANEL} mx-auto max-w-lg space-y-6 p-6 sm:p-8`}>
        {error && <ErrorNote>{error}</ErrorNote>}

        {!error && !order && <p className="text-sm text-zinc-400">Confirming your payment…</p>}

        {isPaid && (
          <>
            <div>
              <p className="text-xs text-[#8A8F98]">{order.eventTitle}</p>
              <h1 className="text-xl font-semibold">You are going</h1>
              <p className="mt-1 text-sm text-zinc-400">
                {order.tickets.length} pass{order.tickets.length === 1 ? '' : 'es'} issued. Total paid {formatCents(order.totalCents)}.
              </p>
            </div>
            <ul className="space-y-2">
              {order.tickets.map((ticket) => (
                <li key={ticket.passPath} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-black/30 p-3 text-sm">
                  <span className="flex items-center gap-2 text-zinc-300">
                    <Ticket className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {ticket.tierName}
                    {ticket.holderName ? <span className="text-zinc-500">· {ticket.holderName}</span> : null}
                  </span>
                  <Link to={ticket.passPath} className="text-violet-300 hover:text-violet-200">View pass</Link>
                </li>
              ))}
            </ul>
          </>
        )}

        {needsRetry && (
          <div className="space-y-4">
            <div>
              <h1 className="text-xl font-semibold">Payment was not completed</h1>
              <p className="mt-1 text-sm text-zinc-400">No money was taken for this order. You can try again.</p>
            </div>
            <Link to={retryHref} className={BTN_PRIMARY}>Try again</Link>
          </div>
        )}

        {!error && order && !isPaid && !needsRetry && (
          <p className="text-sm text-zinc-400">Waiting for payment confirmation. This page updates automatically.</p>
        )}
      </div>
    </main>
  )
}
