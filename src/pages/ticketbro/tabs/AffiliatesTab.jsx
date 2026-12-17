import { useEffect, useMemo, useRef, useState } from 'react'
import { Copy, Search, X } from 'lucide-react'
import Modal from '../../../components/Modal'
import DeleteButton from '../../../components/DeleteButton'
import { deleteAffiliate, fetchAffiliates, fetchOrders, saveAffiliate } from '../../../lib/ticketbro/data'
import { COMMISSION_TYPES, centsToInput, commissionCents, formatCents, isValidSlug, parseAmountToCents, slugify } from '../../../lib/ticketbro/money'
import { useAuth } from '../../../context/AuthContext'
import { BTN_PRIMARY, BTN_SECONDARY, EmptyState, ErrorNote, Field, INPUT, PANEL, Sparkline, Toggle } from '../components/TicketBroUi'
import { isValidAccountNumber, isValidBranchCode } from '../../../lib/ticketbro/banks'

const DAY_MS = 86400000

// Commission figures are derived from paid orders, one order item at a time.
function summarise(affiliate, orders) {
  const mine = orders.filter((order) => order.promoterId === affiliate.id)
  let tickets = 0
  let salesCents = 0
  let commission = 0
  for (const order of mine) {
    // Sales exclude the buyer-paid processing fee, which is not promoter revenue.
    salesCents += order.totalCents - (order.feeCents ?? 0)
    for (const item of order.items) {
      tickets += item.quantity
      commission += commissionCents(affiliate, item.unitPriceCents, item.quantity)
    }
  }
  return { orders: mine, tickets, salesCents, commission }
}

// Tickets per day for the last seven days, oldest first, used for the sparkline.
function weeklyTickets(orders, now = new Date()) {
  const days = Array.from({ length: 7 }, (_, index) => new Date(now.getTime() - (6 - index) * DAY_MS).toDateString())
  return days.map((key) =>
    orders
      .filter((order) => new Date(order.paidAt ?? order.createdAt).toDateString() === key)
      .reduce((sum, order) => sum + order.items.reduce((n, item) => n + item.quantity, 0), 0),
  )
}

const commissionLabel = (affiliate) =>
  affiliate.commissionType === 'fixed'
    ? `${formatCents(affiliate.commissionValue)} / ticket`
    : `${(affiliate.commissionValue / 100).toFixed(affiliate.commissionValue % 100 ? 2 : 0)}% of price`

function linkFor(eventSlug, promoterSlug) {
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  return `${origin}/e/${eventSlug}?ref=${promoterSlug}`
}

function AffiliateModal({ affiliate, userId, eventId, nextSortOrder, onClose, onSaved }) {
  const [name, setName] = useState(affiliate?.promoterName ?? '')
  const [email, setEmail] = useState(affiliate?.promoterEmail ?? '')
  const [slug, setSlug] = useState(affiliate?.slug ?? '')
  const [slugTouched, setSlugTouched] = useState(!!affiliate)
  const [commissionType, setCommissionType] = useState(affiliate?.commissionType ?? 'percent')
  const [commissionInput, setCommissionInput] = useState(() => {
    if (!affiliate) return ''
    return affiliate.commissionType === 'fixed' ? centsToInput(affiliate.commissionValue) : String(affiliate.commissionValue / 100)
  })
  const [description, setDescription] = useState(affiliate?.description ?? '')
  const [isActive, setIsActive] = useState(affiliate ? affiliate.isActive : true)
  const [payoutBankName, setPayoutBankName] = useState(affiliate?.payoutBankName ?? '')
  const [payoutAccountNumber, setPayoutAccountNumber] = useState(affiliate?.payoutAccountNumber ?? '')
  const [payoutBranchCode, setPayoutBranchCode] = useState(affiliate?.payoutBranchCode ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const onName = (value) => {
    setName(value)
    if (!slugTouched) setSlug(slugify(value))
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!name.trim()) return setError('Add the promoter’s name.')
    if (!isValidSlug(slug)) return setError('The link slug can only use lowercase letters, numbers and single hyphens.')
    let commissionValue
    if (commissionType === 'fixed') {
      commissionValue = parseAmountToCents(commissionInput)
    } else {
      const percent = Number(commissionInput)
      // Stored as basis points so 12.5% becomes 1250.
      commissionValue = Number.isFinite(percent) && commissionInput.trim() !== '' && percent >= 0 && percent <= 100 ? Math.round(percent * 100) : null
    }
    if (commissionValue === null) {
      return setError(commissionType === 'fixed' ? 'Enter a fixed amount in rand per ticket, for example 20 or 20,50.' : 'Enter a percentage between 0 and 100.')
    }
    if (payoutAccountNumber && !isValidAccountNumber(payoutAccountNumber)) return setError('The promoter account number must be 6 to 16 digits.')
    if (payoutBranchCode && !isValidBranchCode(payoutBranchCode)) return setError('The branch code must be 6 digits.')
    setSaving(true)
    setError('')
    try {
      const saved = await saveAffiliate(userId, eventId, {
        id: affiliate?.id,
        promoterName: name.trim(),
        promoterEmail: email.trim(),
        slug,
        commissionType,
        commissionValue,
        description: description.trim(),
        isActive,
        sortOrder: nextSortOrder,
        payoutBankName: payoutBankName.trim(),
        payoutAccountNumber,
        payoutBranchCode,
      })
      onSaved(saved, !affiliate)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal
      title={affiliate ? 'Edit promoter link' : 'Create affiliate link'}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={BTN_SECONDARY}>Cancel</button>
          <button type="submit" form="ticketbro-affiliate-form" disabled={saving} className={BTN_PRIMARY}>
            {saving ? 'Saving…' : 'Save link'}
          </button>
        </>
      }
    >
      <form id="ticketbro-affiliate-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Promoter name">
          {(id) => <input id={id} className={INPUT} value={name} onChange={(e) => onName(e.target.value)} autoFocus />}
        </Field>
        <Field label="Promoter email">
          {(id) => <input id={id} type="email" className={INPUT} value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <Field label="Custom link slug" className="sm:col-span-2" hint={`Link: /e/[event-slug]?ref=${slug || '[promoter-slug]'}`}>
          {(id) => (
            <input
              id={id}
              className={`${INPUT} font-mono`}
              value={slug}
              onChange={(e) => {
                setSlugTouched(true)
                setSlug(e.target.value.toLowerCase())
              }}
            />
          )}
        </Field>
        <Field label="Commission type">
          {(id) => (
            <select id={id} className={INPUT} value={commissionType} onChange={(e) => setCommissionType(e.target.value)}>
              {COMMISSION_TYPES.map((type) => <option key={type.id} value={type.id}>{type.label}</option>)}
            </select>
          )}
        </Field>
        <Field label={commissionType === 'fixed' ? 'Amount per ticket (ZAR)' : 'Percentage of ticket price'}>
          {(id) => <input id={id} inputMode="decimal" className={`${INPUT} tabular-nums`} value={commissionInput} onChange={(e) => setCommissionInput(e.target.value)} />}
        </Field>
        <div className="sm:col-span-2 border-t border-white/[0.06] pt-4">
          <p className="mb-3 text-xs font-medium text-[#8A8F98]">Promoter payout bank (optional, used for EFT export)</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Bank name" className="sm:col-span-2">
              {(id) => <input id={id} className={INPUT} value={payoutBankName} onChange={(e) => setPayoutBankName(e.target.value)} />}
            </Field>
            <Field label="Account number" hint="Digits only.">
              {(id) => <input id={id} inputMode="numeric" className={`${INPUT} font-mono tabular-nums`} value={payoutAccountNumber} onChange={(e) => setPayoutAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 16))} />}
            </Field>
            <Field label="Branch code">
              {(id) => <input id={id} inputMode="numeric" className={`${INPUT} font-mono tabular-nums`} value={payoutBranchCode} onChange={(e) => setPayoutBranchCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />}
            </Field>
          </div>
        </div>
        <Field label="Description (optional)" className="sm:col-span-2">
          {(id) => <textarea id={id} rows={2} className={INPUT} value={description} onChange={(e) => setDescription(e.target.value)} />}
        </Field>
        <div className="sm:col-span-2">
          <Toggle checked={isActive} onChange={setIsActive} label="Link active" description="Inactive links stop attributing new sales." />
        </div>
        {error && <div className="sm:col-span-2"><ErrorNote>{error}</ErrorNote></div>}
      </form>
    </Modal>
  )
}

function DetailsDrawer({ affiliate, stats, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <aside
        role="dialog"
        aria-label={`${affiliate.promoterName} details`}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col gap-5 overflow-y-auto border-l border-white/[0.08] bg-[#0A0A0D] p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold text-white">{affiliate.promoterName}</p>
            <p className="truncate text-xs text-[#8A8F98]">{affiliate.promoterEmail || 'No email'}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close details" className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm tabular-nums">
          <div className={`${PANEL} p-4`}><p className="text-xs text-[#8A8F98]">Tickets</p><p className="mt-1 text-lg font-semibold text-white">{stats.tickets}</p></div>
          <div className={`${PANEL} p-4`}><p className="text-xs text-[#8A8F98]">Sales</p><p className="mt-1 text-lg font-semibold text-white">{formatCents(stats.salesCents)}</p></div>
          <div className={`${PANEL} col-span-2 p-4`}>
            <p className="text-xs text-[#8A8F98]">Commission owed</p>
            <p className="mt-1 text-lg font-semibold text-white">{formatCents(Math.max(stats.commission - (affiliate.commissionPaidCents ?? 0), 0))}</p>
            <p className="mt-1 text-xs text-zinc-500">Paid so far {formatCents(affiliate.commissionPaidCents ?? 0)}. Mark payments in Payouts &amp; Banking.</p>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-medium tracking-[0.18em] text-[#8A8F98] uppercase">Orders</p>
          {stats.orders.length === 0 ? (
            <p className="text-sm text-[#8A8F98]">No paid orders from this link yet.</p>
          ) : (
            <ul className="space-y-2">
              {stats.orders.map((order) => (
                <li key={order.id} className={`${PANEL} flex items-center justify-between gap-3 p-3 text-sm`}>
                  <div className="min-w-0">
                    <p className="truncate text-white">{order.buyerName || order.buyerEmail || 'Guest'}</p>
                    <p className="text-xs text-[#8A8F98]">{new Date(order.paidAt ?? order.createdAt).toLocaleDateString('en-ZA')}</p>
                  </div>
                  <p className="shrink-0 font-medium text-white tabular-nums">{formatCents(order.totalCents)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  )
}

export default function AffiliatesTab({ event, ctaSignal }) {
  const { currentUser } = useAuth()
  const userId = currentUser?.id
  const [affiliates, setAffiliates] = useState([])
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null)
  const [drawerId, setDrawerId] = useState(null)
  const [copiedId, setCopiedId] = useState(null)
  const seenSignal = useRef(ctaSignal)

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchAffiliates(event.id), fetchOrders(event.id)])
      .then(([affiliateRows, orderRows]) => {
        if (cancelled) return
        setAffiliates(affiliateRows)
        setOrders(orderRows.filter((order) => order.status === 'paid'))
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [event.id])

  useEffect(() => {
    if (ctaSignal !== seenSignal.current) {
      seenSignal.current = ctaSignal
      setEditing({ isNew: true })
    }
  }, [ctaSignal])

  const statsById = useMemo(() => {
    const map = new Map()
    for (const affiliate of affiliates) map.set(affiliate.id, summarise(affiliate, orders))
    return map
  }, [affiliates, orders])

  const visible = affiliates.filter((affiliate) => {
    const needle = query.trim().toLowerCase()
    if (!needle) return true
    return affiliate.promoterName.toLowerCase().includes(needle) || affiliate.slug.includes(needle)
  })

  const totals = [...statsById.values()].reduce(
    (acc, stats) => ({ sales: acc.sales + stats.salesCents, commission: acc.commission + stats.commission }),
    { sales: 0, commission: 0 },
  )
  const activeCount = affiliates.filter((affiliate) => affiliate.isActive).length
  const drawerAffiliate = affiliates.find((affiliate) => affiliate.id === drawerId)

  const handleSaved = (saved, isNew) => {
    setAffiliates((current) => (isNew ? [...current, saved] : current.map((item) => (item.id === saved.id ? saved : item))))
    setEditing(null)
  }

  const handleDelete = async (affiliate) => {
    try {
      await deleteAffiliate(affiliate.id)
      setAffiliates((current) => current.filter((item) => item.id !== affiliate.id))
    } catch (err) {
      setError(err.message)
    }
  }

  const copy = async (affiliate) => {
    try {
      await navigator.clipboard.writeText(linkFor(event.slug, affiliate.slug))
      setCopiedId(affiliate.id)
      setTimeout(() => setCopiedId((current) => (current === affiliate.id ? null : current)), 1500)
    } catch {
      setError('Could not copy to the clipboard. Select the link and copy it manually.')
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className={`${PANEL} p-5`}>
          <p className="text-xs text-[#8A8F98]">Active promoters</p>
          <p className="mt-2 text-2xl font-semibold text-white tabular-nums">{activeCount} <span className="text-sm font-normal text-zinc-500">of {affiliates.length}</span></p>
        </div>
        <div className={`${PANEL} p-5`}>
          <p className="text-xs text-[#8A8F98]">Promoter sales</p>
          <p className="mt-2 text-2xl font-semibold text-white tabular-nums">{formatCents(totals.sales)}</p>
        </div>
        <div className={`${PANEL} p-5`}>
          <p className="text-xs text-[#8A8F98]">Commission earned</p>
          <p className="mt-2 text-2xl font-semibold text-white tabular-nums">{formatCents(totals.commission)}</p>
        </div>
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
        <input type="search" aria-label="Search promoters" placeholder="Search promoters" className={`${INPUT} pl-9`} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {loading ? (
        <p className="text-sm text-[#8A8F98]">Loading promoters…</p>
      ) : affiliates.length === 0 ? (
        <EmptyState
          title="No promoter links yet"
          description="Create a link for each promoter. Sales made through it are credited to them and their commission is tracked."
          action={
            <button type="button" onClick={() => setEditing({ isNew: true })} className={BTN_PRIMARY}>
              Create affiliate link
            </button>
          }
        />
      ) : (
        <div className={`${PANEL} overflow-x-auto`}>
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="text-xs text-[#8A8F98]">
              <tr className="border-b border-white/[0.06]">
                <th className="px-4 py-3 font-medium">Promoter</th>
                <th className="px-4 py-3 font-medium">Tracking link</th>
                <th className="px-4 py-3 font-medium">7 days</th>
                <th className="px-4 py-3 text-right font-medium">Tickets</th>
                <th className="px-4 py-3 text-right font-medium">Sales</th>
                <th className="px-4 py-3 text-right font-medium">Commission</th>
                <th className="px-4 py-3 text-right font-medium"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {visible.map((affiliate) => {
                const stats = statsById.get(affiliate.id) ?? { tickets: 0, salesCents: 0, commission: 0, orders: [] }
                return (
                  <tr key={affiliate.id} className="align-middle">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className={`h-2 w-2 shrink-0 rounded-full ${affiliate.isActive ? 'bg-emerald-400' : 'bg-zinc-600'}`} aria-label={affiliate.isActive ? 'Active' : 'Inactive'} />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-white">{affiliate.promoterName}</p>
                          <p className="text-xs text-[#8A8F98]">{commissionLabel(affiliate)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <code className="max-w-[16rem] truncate rounded-lg bg-black/30 px-2 py-1 text-xs text-zinc-300">?ref={affiliate.slug}</code>
                        <button type="button" onClick={() => copy(affiliate)} className={`${BTN_SECONDARY} px-2.5 py-1 text-xs`}>
                          <Copy className="h-3 w-3" aria-hidden="true" /> {copiedId === affiliate.id ? 'Copied' : 'Copy Link'}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Sparkline values={weeklyTickets(stats.orders)} className="h-8 w-24" />
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{stats.tickets}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatCents(stats.salesCents)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatCents(stats.commission)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button type="button" onClick={() => setDrawerId(affiliate.id)} className={`${BTN_SECONDARY} px-2.5 py-1 text-xs`}>Details</button>
                        <button type="button" onClick={() => setEditing(affiliate)} className={`${BTN_SECONDARY} px-2.5 py-1 text-xs`}>Edit</button>
                        <DeleteButton label={`the ${affiliate.promoterName} link`} onConfirm={() => handleDelete(affiliate)} />
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {visible.length === 0 && <p className="px-4 py-6 text-center text-sm text-[#8A8F98]">No promoters match “{query}”.</p>}
        </div>
      )}

      {editing && (
        <AffiliateModal
          affiliate={editing.isNew ? null : editing}
          userId={userId}
          eventId={event.id}
          nextSortOrder={affiliates.length}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
        />
      )}

      {drawerAffiliate && (
        <DetailsDrawer affiliate={drawerAffiliate} stats={statsById.get(drawerAffiliate.id)} onClose={() => setDrawerId(null)} />
      )}
    </div>
  )
}
