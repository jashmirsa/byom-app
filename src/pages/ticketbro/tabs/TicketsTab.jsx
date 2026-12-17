import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Pencil, Search, Ticket, Trash2 } from 'lucide-react'
import Modal from '../../../components/Modal'
import DeleteButton from '../../../components/DeleteButton'
import { useAuth } from '../../../context/AuthContext'
import {
  clearTestOrders,
  deleteTier,
  fetchAffiliates,
  fetchLineup,
  fetchOrders,
  fetchSoldCounts,
  fetchTiers,
  saveTier,
  saveTierOrder,
} from '../../../lib/ticketbro/data'
import { TIER_COLORS, centsToInput, commissionCents, formatCents, parseAmountToCents, reorderList, tierStatus } from '../../../lib/ticketbro/money'
import { formatEventDate } from '../TicketBroHome'
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  EmptyState,
  ErrorNote,
  Field,
  INPUT,
  LABEL,
  PANEL,
  ProgressRing,
  Sparkline,
  StatusPill,
  Toggle,
} from '../components/TicketBroUi'

const TONE_BY_STATUS = { Active: 'live', Upcoming: 'neutral', Hidden: 'muted', 'Sales ended': 'neutral', 'Sold out': 'warn' }
const DAY_MS = 86400000

const dayKey = (date) => new Date(date).toDateString()

// Daily totals (in cents) for the last `days` days, oldest first.
function dailyTotals(orders, days, now = new Date()) {
  const buckets = Array.from({ length: days }, (_, index) => {
    const day = new Date(now.getTime() - (days - 1 - index) * DAY_MS)
    return { key: dayKey(day), label: day.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' }), cents: 0 }
  })
  const lookup = new Map(buckets.map((bucket) => [bucket.key, bucket]))
  for (const order of orders) {
    const bucket = lookup.get(dayKey(order.paidAt ?? order.createdAt))
    if (bucket) bucket.cents += order.totalCents
  }
  return buckets
}

function KpiCard({ label, value, sub, children }) {
  return (
    <div className={`${PANEL} flex min-w-0 flex-col gap-3 p-5`}>
      <p className="text-xs font-medium text-[#8A8F98]">{label}</p>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-2xl font-semibold text-white tabular-nums">{value}</p>
          {sub && <p className="mt-1 text-xs text-[#8A8F98] tabular-nums">{sub}</p>}
        </div>
        {children}
      </div>
    </div>
  )
}

function SalesChart({ buckets }) {
  const max = Math.max(...buckets.map((bucket) => bucket.cents), 1)
  return (
    <div className="flex h-48 items-end gap-1.5" role="img" aria-label="Sales by day">
      {buckets.map((bucket) => (
        <div key={bucket.key} className="group flex h-full min-w-0 flex-1 flex-col justify-end">
          <div
            title={`${bucket.label}: ${formatCents(bucket.cents)}`}
            className="rounded-t-md bg-gradient-to-t from-violet-600/60 to-violet-300/80 transition group-hover:to-white"
            style={{ height: `${Math.max((bucket.cents / max) * 100, bucket.cents ? 4 : 1)}%` }}
          />
        </div>
      ))}
    </div>
  )
}

function TierDonut({ tiers, soldCounts }) {
  const total = tiers.reduce((sum, tier) => sum + (soldCounts[tier.id] ?? 0), 0)
  if (!total) return <p className="py-10 text-center text-sm text-[#8A8F98]">No sales yet.</p>
  let cursor = 0
  const stops = tiers
    .map((tier) => {
      const share = (soldCounts[tier.id] ?? 0) / total
      const start = cursor
      cursor += share * 100
      return share ? `${tier.color} ${start}% ${cursor}%` : null
    })
    .filter(Boolean)
  return (
    <div className="flex flex-wrap items-center gap-6">
      <div
        className="relative h-36 w-36 shrink-0 rounded-full"
        style={{ background: `conic-gradient(${stops.join(', ')})` }}
        role="img"
        aria-label={`${total} tickets sold across ${tiers.length} tiers`}
      >
        <div className="absolute inset-4 flex flex-col items-center justify-center rounded-full bg-[#0A0A0D]">
          <span className="text-lg font-semibold text-white tabular-nums">{total}</span>
          <span className="text-[10px] text-[#8A8F98]">sold</span>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-2">
        {tiers.map((tier) => (
          <li key={tier.id} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2 text-zinc-300">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: tier.color }} aria-hidden="true" />
              <span className="truncate">{tier.name}</span>
            </span>
            <span className="tabular-nums text-zinc-400">{soldCounts[tier.id] ?? 0}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function TierModal({ tier, userId, eventId, nextSortOrder, onClose, onSaved }) {
  const [name, setName] = useState(tier?.name ?? '')
  const [price, setPrice] = useState(tier ? centsToInput(tier.priceCents) : '')
  const [cap, setCap] = useState(tier?.quantityCap ?? '')
  const [salesStart, setSalesStart] = useState(tier?.salesStart ? tier.salesStart.slice(0, 16) : '')
  const [salesEnd, setSalesEnd] = useState(tier?.salesEnd ? tier.salesEnd.slice(0, 16) : '')
  const [color, setColor] = useState(tier?.color ?? TIER_COLORS[0])
  const [isHidden, setIsHidden] = useState(!!tier?.isHidden)
  const [isClosed, setIsClosed] = useState(!!tier?.isClosed)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event) => {
    event.preventDefault()
    const priceCents = parseAmountToCents(price)
    if (!name.trim()) return setError('Give the tier a name.')
    if (priceCents === null) return setError('Enter a price in rand, for example 150 or R 1 200,50.')
    const quantityCap = cap === '' ? null : Math.floor(Number(cap))
    if (quantityCap !== null && (!Number.isFinite(quantityCap) || quantityCap < 0)) return setError('Quantity must be a whole number, or blank for unlimited.')
    setSaving(true)
    setError('')
    try {
      const saved = await saveTier(userId, eventId, {
        id: tier?.id,
        name: name.trim(),
        priceCents,
        quantityCap,
        salesStart: salesStart ? new Date(salesStart).toISOString() : null,
        salesEnd: salesEnd ? new Date(salesEnd).toISOString() : null,
        color,
        isHidden,
        isClosed,
        sortOrder: tier?.sortOrder ?? nextSortOrder,
      })
      onSaved(saved, !tier)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal
      title={tier ? 'Edit ticket tier' : 'Add ticket tier'}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={BTN_SECONDARY}>Cancel</button>
          <button type="submit" form="ticketbro-tier-form" disabled={saving} className={BTN_PRIMARY}>
            {saving ? 'Saving…' : 'Save tier'}
          </button>
        </>
      }
    >
      <form id="ticketbro-tier-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Tier name" className="sm:col-span-2">
          {(id) => <input id={id} className={INPUT} value={name} placeholder="Early Bird" onChange={(e) => setName(e.target.value)} autoFocus />}
        </Field>
        <Field label="Price (ZAR)">
          {(id) => <input id={id} inputMode="decimal" className={`${INPUT} tabular-nums`} value={price} placeholder="150.00" onChange={(e) => setPrice(e.target.value)} />}
        </Field>
        <Field label="Quantity cap" hint="Leave blank for unlimited.">
          {(id) => <input id={id} inputMode="numeric" className={`${INPUT} tabular-nums`} value={cap} onChange={(e) => setCap(e.target.value)} />}
        </Field>
        <Field label="Sales open">
          {(id) => <input id={id} type="datetime-local" className={INPUT} value={salesStart} onChange={(e) => setSalesStart(e.target.value)} />}
        </Field>
        <Field label="Sales close">
          {(id) => <input id={id} type="datetime-local" className={INPUT} value={salesEnd} onChange={(e) => setSalesEnd(e.target.value)} />}
        </Field>
        <div className="sm:col-span-2">
          <p className={LABEL}>Colour</p>
          <div className="mt-2 flex gap-2" role="radiogroup" aria-label="Tier colour">
            {TIER_COLORS.map((swatch) => (
              <button
                key={swatch}
                type="button"
                role="radio"
                aria-checked={color === swatch}
                aria-label={swatch}
                onClick={() => setColor(swatch)}
                className={`h-7 w-7 rounded-full ring-offset-2 ring-offset-[#0A0A0D] transition ${color === swatch ? 'ring-2 ring-white' : ''}`}
                style={{ background: swatch }}
              />
            ))}
          </div>
        </div>
        <div className="space-y-4 sm:col-span-2">
          <Toggle checked={isHidden} onChange={setIsHidden} label="Hidden" description="Not shown on the public page." />
          <Toggle checked={isClosed} onChange={setIsClosed} label="Close sales" description="Stop selling this tier now." />
        </div>
        {error && <div className="sm:col-span-2"><ErrorNote>{error}</ErrorNote></div>}
      </form>
    </Modal>
  )
}

export default function TicketsTab({ event, ctaSignal }) {
  const { currentUser } = useAuth()
  const userId = currentUser?.id
  const [tiers, setTiers] = useState([])
  const [soldCounts, setSoldCounts] = useState({})
  const [orders, setOrders] = useState([])
  const [affiliates, setAffiliates] = useState([])
  const [lineup, setLineup] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [range, setRange] = useState(14)
  const [query, setQuery] = useState('')
  const [dragIndex, setDragIndex] = useState(null)
  const seenSignal = useRef(ctaSignal)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      fetchTiers(event.id),
      fetchSoldCounts(event.id),
      fetchOrders(event.id),
      fetchAffiliates(event.id),
      fetchLineup(event.id),
    ])
      .then(([tierRows, sold, orderRows, affiliateRows, lineupRows]) => {
        if (cancelled) return
        setTiers(tierRows)
        setSoldCounts(sold)
        setOrders(orderRows)
        setAffiliates(affiliateRows)
        setLineup(lineupRows)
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

  const paidOrders = useMemo(() => orders.filter((order) => order.status === 'paid'), [orders])
  const totalSold = tiers.reduce((sum, tier) => sum + (soldCounts[tier.id] ?? 0), 0)
  const totalCapacity = tiers.reduce((sum, tier) => sum + (tier.quantityCap ?? 0), 0)
  const hasUnlimited = tiers.some((tier) => tier.quantityCap === null || tier.quantityCap === undefined)
  const grossCents = paidOrders.reduce((sum, order) => sum + order.totalCents, 0)
  const todayKey = dayKey(new Date())
  const todaySold = paidOrders
    .filter((order) => dayKey(order.paidAt ?? order.createdAt) === todayKey)
    .reduce((sum, order) => sum + order.items.reduce((n, item) => n + item.quantity, 0), 0)
  const grossSpark = dailyTotals(paidOrders, 7).map((bucket) => bucket.cents)

  const promoterOrders = paidOrders.filter((order) => order.promoterId)
  const promoterCents = promoterOrders.reduce((sum, order) => sum + order.totalCents, 0)
  const promoterTickets = promoterOrders.reduce((sum, order) => sum + order.items.reduce((n, item) => n + item.quantity, 0), 0)
  const activePromoters = affiliates.filter((affiliate) => affiliate.isActive).length
  const commissionTotal = promoterOrders.reduce((sum, order) => {
    const affiliate = affiliates.find((item) => item.id === order.promoterId)
    if (!affiliate) return sum
    const ticketCount = order.items.reduce((n, item) => n + item.quantity, 0)
    return sum + commissionCents(affiliate, order.subtotalCents / Math.max(ticketCount, 1), ticketCount)
  }, 0)
  const avgCommission = promoterTickets ? commissionTotal / promoterTickets : 0

  const djCount = lineup.filter((card) => card.role !== 'Event Host / MC').length
  const hostCount = lineup.length - djCount

  const chartBuckets = useMemo(() => dailyTotals(paidOrders, range), [paidOrders, range])

  const filteredOrders = orders.filter((order) => {
    if (!query.trim()) return true
    const needle = query.trim().toLowerCase()
    return [order.buyerName, order.buyerEmail, order.id].some((value) => value?.toLowerCase().includes(needle))
  })

  const tierName = (id) => tiers.find((tier) => tier.id === id)?.name ?? 'Tier'

  const onSaved = (saved, isNew) => {
    setTiers((current) => (isNew ? [...current, saved] : current.map((tier) => (tier.id === saved.id ? saved : tier))))
    setEditing(null)
  }

  const quickToggle = async (tier, patch) => {
    setError('')
    try {
      onSaved(await saveTier(userId, event.id, { ...tier, ...patch }), false)
    } catch (err) {
      setError(err.message)
    }
  }

  const moveTier = async (fromIndex, toIndex) => {
    const next = reorderList(tiers, fromIndex, toIndex)
    if (next === tiers) return
    setTiers(next)
    try {
      await saveTierOrder(next.map((tier, index) => ({ ...tier, sortOrder: index })))
    } catch (err) {
      setError(err.message)
    }
  }

  const removeTier = async (tier) => {
    try {
      await deleteTier(tier.id)
      setTiers((current) => current.filter((item) => item.id !== tier.id))
    } catch (err) {
      setError(err.message)
    }
  }

  const [clearingTests, setClearingTests] = useState(false)
  const testOrderCount = useMemo(() => orders.filter((order) => order.isTest).length, [orders])

  const clearTests = async () => {
    if (!window.confirm(`Delete ${testOrderCount} test order(s) and their tickets? This cannot be undone.`)) return
    setClearingTests(true)
    try {
      await clearTestOrders(event.id)
      const [sold, orderRows] = await Promise.all([fetchSoldCounts(event.id), fetchOrders(event.id)])
      setSoldCounts(sold)
      setOrders(orderRows)
    } catch (err) {
      setError(err.message)
    } finally {
      setClearingTests(false)
    }
  }

  if (loading) return <p className="text-sm text-[#8A8F98]">Loading sales…</p>

  return (
    <div className="space-y-6">
      {error && <ErrorNote>{error}</ErrorNote>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Tickets sold"
          value={<>{totalSold}<span className="text-base text-zinc-500"> / {hasUnlimited ? '∞' : totalCapacity}</span></>}
          sub={`${todaySold > 0 ? '+' : ''}${todaySold} today`}
        >
          <ProgressRing value={hasUnlimited || !totalCapacity ? 0 : totalSold / totalCapacity} />
        </KpiCard>
        <KpiCard label="Gross sales" value={formatCents(grossCents)} sub="Paid orders">
          <Sparkline values={grossSpark} />
        </KpiCard>
        <KpiCard
          label="Promoter affiliate sales"
          value={formatCents(promoterCents)}
          sub={`${activePromoters} active promoter${activePromoters === 1 ? '' : 's'} · avg ${formatCents(avgCommission)} commission/ticket`}
        />
        <KpiCard
          label="Lineup & hosts"
          value={lineup.length}
          sub={`${djCount} DJ${djCount === 1 ? '' : 's'} · ${hostCount} host${hostCount === 1 ? '' : 's'}`}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className={`${PANEL} space-y-4 p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-white">Sales over time</h3>
            <label className="sr-only" htmlFor="ticketbro-sales-range">Date range</label>
            <select id="ticketbro-sales-range" value={range} onChange={(e) => setRange(Number(e.target.value))} className="rounded-lg border border-white/[0.08] bg-black/40 px-2.5 py-1.5 text-xs text-zinc-200 outline-none">
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
            </select>
          </div>
          <SalesChart buckets={chartBuckets} />
          {!paidOrders.length && <p className="text-xs text-zinc-500">Sales appear here once tickets are sold.</p>}
        </section>
        <section className={`${PANEL} space-y-4 p-5`}>
          <h3 className="text-sm font-semibold text-white">By ticket class</h3>
          <TierDonut tiers={tiers} soldCounts={soldCounts} />
        </section>
      </div>

      <section className={`${PANEL} space-y-4 p-5`}>
        <div>
          <h3 className="text-sm font-semibold text-white">Ticket tiers</h3>
          <p className="mt-1 text-xs text-[#8A8F98]">Drag rows or use the arrows to reorder. Sold counts include comps.</p>
        </div>
        {tiers.length === 0 ? (
          <EmptyState title="No tiers yet" description="Add a tier such as Early Bird, Phase 1 or VIP to start selling." />
        ) : (
          <ul className="divide-y divide-white/[0.06]">
            {tiers.map((tier, index) => {
              const sold = soldCounts[tier.id] ?? 0
              const status = tierStatus(tier, sold)
              return (
                <li
                  key={tier.id}
                  draggable
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    moveTier(dragIndex, index)
                    setDragIndex(null)
                  }}
                  className="flex flex-wrap items-center gap-3 py-3 sm:flex-nowrap"
                >
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: tier.color }} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white">{tier.name}</p>
                    <p className="text-xs text-[#8A8F98] tabular-nums">
                      {formatCents(tier.priceCents)} · {sold} / {tier.quantityCap ?? '∞'} sold
                      {tier.salesEnd && ` · closes ${formatEventDate(tier.salesEnd)}`}
                    </p>
                  </div>
                  <StatusPill tone={TONE_BY_STATUS[status]}>{status}</StatusPill>
                  <div className="flex items-center gap-1.5">
                    <button type="button" aria-label={`Move ${tier.name} up`} disabled={index === 0} onClick={() => moveTier(index, index - 1)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30">
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button type="button" aria-label={`Move ${tier.name} down`} disabled={index === tiers.length - 1} onClick={() => moveTier(index, index + 1)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30">
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => quickToggle(tier, { isHidden: !tier.isHidden })} className={`${BTN_SECONDARY} px-2.5 py-1.5 text-xs`}>
                      {tier.isHidden ? 'Show' : 'Hide'}
                    </button>
                    <button type="button" onClick={() => quickToggle(tier, { isClosed: !tier.isClosed })} className={`${BTN_SECONDARY} px-2.5 py-1.5 text-xs`}>
                      {tier.isClosed ? 'Reopen' : 'Close'}
                    </button>
                    <button type="button" aria-label={`Edit ${tier.name}`} onClick={() => setEditing(tier)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white">
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <DeleteButton label={`Delete ${tier.name}`} onConfirm={() => removeTier(tier)} />
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className={`${PANEL} space-y-4 p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-white">Sales history</h3>
          <div className="flex flex-wrap items-center gap-3">
            {testOrderCount > 0 && (
              <button type="button" onClick={clearTests} disabled={clearingTests} className={`${BTN_SECONDARY} px-3 py-2 text-xs`}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {clearingTests ? 'Clearing…' : `Clear ${testOrderCount} test order${testOrderCount === 1 ? '' : 's'}`}
              </button>
            )}
            <label className="relative min-w-0 flex-1 sm:max-w-xs">
              <span className="sr-only">Search orders</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
              <input className={`${INPUT} pl-9`} placeholder="Search buyer or order" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          </div>
        </div>
        {filteredOrders.length === 0 ? (
          <EmptyState title="No orders yet" description="Orders appear here as buyers check out through the public event page." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs text-[#8A8F98]">
                <tr>
                  <th className="py-2 font-medium">Buyer</th>
                  <th className="font-medium">Tiers</th>
                  <th className="font-medium">Promoter</th>
                  <th className="font-medium">Status</th>
                  <th className="text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="text-zinc-300">
                    <td className="py-2.5">
                      <p className="text-white">{order.buyerName || 'Guest'}</p>
                      <p className="text-xs text-zinc-500">{order.buyerEmail}</p>
                    </td>
                    <td className="text-xs">{order.items.map((item) => `${item.quantity}× ${tierName(item.tierId)}`).join(', ')}</td>
                    <td className="text-xs">{affiliates.find((a) => a.id === order.promoterId)?.promoterName ?? '—'}</td>
                    <td>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusPill tone={order.status === 'paid' ? 'live' : 'neutral'}>{order.status}</StatusPill>
                        {order.isTest && <StatusPill tone="neutral">Test</StatusPill>}
                      </div>
                    </td>
                    <td className="text-right tabular-nums">{formatCents(order.totalCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={`${PANEL} flex flex-wrap items-center gap-4 p-5`}>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
          <Ticket className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-white">Issue tickets</h3>
          <p className="mt-1 text-xs text-[#8A8F98]">Anonymous PDF batches and email guestlist tickets are added in the next release.</p>
        </div>
      </section>

      {editing && (
        <TierModal
          tier={editing.isNew ? null : editing}
          userId={userId}
          eventId={event.id}
          nextSortOrder={tiers.length}
          onClose={() => setEditing(null)}
          onSaved={onSaved}
        />
      )}
    </div>
  )
}
