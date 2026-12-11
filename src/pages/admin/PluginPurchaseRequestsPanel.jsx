import { useCallback, useEffect, useState } from 'react'
import { useToast } from '../../context/ToastContext'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'
import { approveEftRequest, fetchPurchaseRequests, rejectEftRequest } from '../../lib/plugins'

const STATUS_STYLES = {
  pending: 'bg-amber-400/15 text-amber-200',
  approved: 'bg-emerald-400/15 text-emerald-300',
  rejected: 'bg-rose-400/15 text-rose-300',
}

function formatMoney(amount, currency) {
  const value = Number(amount ?? 0)
  return currency === 'USD' ? `$${value.toFixed(2)}` : `R${value.toFixed(2)}`
}

export default function PluginPurchaseRequestsPanel({ onPendingChange }) {
  const { notify } = useToast()
  const [requests, setRequests] = useState([])
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [actingId, setActingId] = useState(null)

  const load = useCallback(async () => {
    try {
      const result = await fetchPurchaseRequests()
      setRequests(result.requests ?? [])
      setPendingCount(result.pending_count ?? 0)
      onPendingChange?.(result.pending_count ?? 0)
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setLoading(false)
    }
  }, [notify, onPendingChange])

  useEffect(() => {
    load()
  }, [load])

  const act = async (request, action) => {
    setActingId(request.id)
    try {
      const result = action === 'approve' ? await approveEftRequest(request.id) : await rejectEftRequest(request.id)
      if (action === 'approve') {
        notify(result.email_sent ? `Serial key issued and emailed to ${request.buyer_email}` : 'Serial key issued')
        result.warnings?.forEach((warning) => notify(warning, 'error'))
      } else {
        notify('Request rejected')
      }
      await load()
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setActingId(null)
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <h2 className="text-sm font-semibold text-white">Purchase requests</h2>
        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-zinc-200">{pendingCount} pending</span>
      </div>

      {loading && <p className="text-sm text-zinc-400">Loading requests…</p>}
      {!loading && requests.length === 0 && <p className="text-sm text-zinc-400">No purchase requests yet.</p>}
      {!loading && requests.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="text-xs tracking-wide text-zinc-500 uppercase">
              <tr>
                <th className="px-3 py-2 font-medium">Buyer</th>
                <th className="px-3 py-2 font-medium">Plugin</th>
                <th className="px-3 py-2 font-medium">Amount</th>
                <th className="px-3 py-2 font-medium">Reference</th>
                <th className="px-3 py-2 font-medium">Proof</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {requests.map((request) => (
                <tr key={request.id}>
                  <td className="px-3 py-3">
                    <p className="font-medium text-white">{request.buyer_name}</p>
                    <p className="text-xs text-zinc-500">{request.buyer_email}</p>
                  </td>
                  <td className="px-3 py-3 text-zinc-300">{request.plugin?.name ?? request.plugin?.slug ?? 'Plugin'}</td>
                  <td className="px-3 py-3 text-zinc-300">{formatMoney(request.amount, request.currency)}</td>
                  <td className="px-3 py-3 font-mono text-xs text-zinc-200">{request.payment_reference}</td>
                  <td className="px-3 py-3 text-xs">
                    {request.proof_signed_url ? (
                      <a href={request.proof_signed_url} target="_blank" rel="noreferrer" className="text-zinc-200 underline underline-offset-4 hover:text-white">
                        View proof
                      </a>
                    ) : (
                      <span className="text-zinc-500">None</span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${STATUS_STYLES[request.status] ?? ''}`}>
                      {request.status}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    {request.status === 'pending' ? (
                      <div className="flex items-center justify-end gap-2">
                        <button type="button" className={BUTTON_GHOST} disabled={actingId === request.id} onClick={() => act(request, 'reject')}>
                          Reject
                        </button>
                        <button type="button" className={BUTTON_PRIMARY} disabled={actingId === request.id} onClick={() => act(request, 'approve')}>
                          {actingId === request.id ? 'Working…' : 'Approve'}
                        </button>
                      </div>
                    ) : (
                      <p className="text-right text-xs text-zinc-500">{request.reviewed_at ? new Date(request.reviewed_at).toLocaleDateString() : ''}</p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
