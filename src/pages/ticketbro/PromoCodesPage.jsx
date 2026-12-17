import { useEffect, useMemo, useRef, useState } from 'react'
import { Copy, RefreshCw, Search } from 'lucide-react'
import Modal from '../../components/Modal'
import DeleteButton from '../../components/DeleteButton'
import {
  deletePromoCode,
  fetchOrders,
  fetchPromoCodes,
  fetchTiers,
  savePromoCode,
} from '../../lib/ticketbro/data'
import {
  PROMO_TYPES,
  centsToInput,
  formatCents,
  formatPromoDiscount,
  generatePromoCode,
  parseAmountToCents,
  promoStatus,
} from '../../lib/ticketbro/money'
import { useAuth } from '../../context/AuthContext'
import { BTN_PRIMARY, BTN_SECONDARY, EmptyState, ErrorNote, Field, INPUT, PANEL, StatusPill, Toggle } from './components/TicketBroUi'

const PREVIEW_PRICE_CENTS = 10000

const STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'live', label: 'Active' },
  { id: 'scheduled', label: 'Scheduled' },
  { id: 'limit', label: 'Limit reached' },
  { id: 'expired', label: 'Expired' },
  { id: 'paused', label: 'Paused' },
]

// Datetime-local strings are read in the browser's local time (SAST for South African organisers).
const toLocalInput = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const promoLink = (eventSlug, code) => {
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  return `${origin}/e/${eventSlug}?promo=${code}`
}

const usageLabel = (promo) =>
  promo.maxRedemptions == null ? `${promo.redemptions} used` : `${promo.redemptions} / ${promo.maxRedemptions} used`

function PromoModal({ promo, eventId, userId, tiers, onClose, onSaved }) {
  const [code, setCode] = useState(promo?.code ?? generatePromoCode())
  const [discountType, setDiscountType] = useState(promo?.discountType ?? 'percent')
  const [discountInput, setDiscountInput] = useState(() => {
    if (!promo) return ''
    return promo.discountType === 'fixed' ? centsToInput(promo.discountValue) : String(promo.discountValue)
  })
  const [tierIds, setTierIds] = useState(promo?.tierIds ?? [])
  const [minTickets, setMinTickets] = useState(String(promo?.minTickets ?? 1))
  const [maxRedemptions, setMaxRedemptions] = useState(promo?.maxRedemptions != null ? String(promo.maxRedemptions) : '')
  const [perEmailLimit, setPerEmailLimit] = useState(promo?.perEmailLimit != null ? String(promo.perEmailLimit) : '')
  const [validFrom, setValidFrom] = useState(toLocalInput(promo?.validFrom))
  const [validUntil, setValidUntil] = useState(toLocalInput(promo?.validUntil))
  const [isActive, setIsActive] = useState(promo ? promo.isActive : true)
  const [internalNote, setInternalNote] = useState(promo?.internalNote ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Live preview: what a buyer pays on a R100 ticket with this code.
  const previewDiscount = useMemo(() => {
    const value = discountType === 'percent' ? Number(discountInput) : parseAmountToCents(discountInput)
    if (!Number.isFinite(value) || value <= 0) return null
    const discount = discountType === 'percent' ? Math.round((PREVIEW_PRICE_CENTS * value) / 100) : value
    return Math.min(discount, PREVIEW_PRICE_CENTS)
  }, [discountType, discountInput])

  const toggleTier = (id) => {
    setTierIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
  }

  const submit = async (event) => {
    event.preventDefault()
    const trimmedCode = code.trim().toUpperCase()
    if (!/^[A-Z0-9][A-Z0-9_-]{2,29}$/.test(trimmedCode)) {
      return setError('Codes use 3-30 letters, numbers, hyphens or underscores.')
    }

    let discountValue
    if (discountType === 'percent') {
      const percent = Number(discountInput)
      if (!Number.isInteger(percent) || percent < 1 || percent > 100) return setError('Enter a whole percentage between 1 and 100.')
      discountValue = percent
    } else {
      discountValue = parseAmountToCents(discountInput)
      if (!discountValue || discountValue <= 0) return setError('Enter a fixed amount in rand, for example 50 or 50,00.')
    }

    const min = Number(minTickets)
    if (!Number.isInteger(min) || min < 1) return setError('Minimum tickets must be a whole number, 1 or more.')

    let maxUses = null
    if (maxRedemptions.trim() !== '') {
      maxUses = Number(maxRedemptions)
      if (!Number.isInteger(maxUses) || maxUses < 1) return setError('Usage limit must be a whole number, 1 or more. Leave blank for unlimited.')
      if (promo && maxUses < promo.redemptions) {
        return setError(`The usage limit cannot be lower than the ${promo.redemptions} already used.`)
      }
    }

    let perEmail = null
    if (perEmailLimit.trim() !== '') {
      perEmail = Number(perEmailLimit)
      if (!Number.isInteger(perEmail) || perEmail < 1) return setError('Per-buyer limit must be a whole number, 1 or more.')
    }

    const from = validFrom ? new Date(validFrom) : null
    const until = validUntil ? new Date(validUntil) : null
    if ((from && Number.isNaN(from.getTime())) || (until && Number.isNaN(until.getTime()))) {
      return setError('Enter valid start and end dates.')
    }
    if (from && until && until <= from) return setError('The end date must be after the start date.')

    setSaving(true)
    setError('')
    try {
      const saved = await savePromoCode(userId, eventId, {
        id: promo?.id,
        code: trimmedCode,
        discountType,
        discountValue,
        tierIds,
        minTickets: min,
        maxRedemptions: maxUses,
        perEmailLimit: perEmail,
        validFrom: from ? from.toISOString() : null,
        validUntil: until ? until.toISOString() : null,
        isActive,
        internalNote: internalNote.trim(),
      })
      onSaved(saved, !promo)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal
      title={promo ? 'Edit promo code' : 'Create promo code'}
      onClose={onClose}
      widthClass="max-w-2xl"
      footer={
        <>
          <button type="button" onClick={onClose} className={BTN_SECONDARY}>Cancel</button>
          <button type="submit" form="ticketbro-promo-form" disabled={saving} className={BTN_PRIMARY}>
            {saving ? 'Saving…' : 'Save code'}
          </button>
        </>
      }
    >
      <form id="ticketbro-promo-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Code" hint="Buyers type this in, not case-sensitive." className="sm:col-span-2">
          {(id) => (
            <div className="flex gap-2">
              <input
                id={id}
                className={`${INPUT} font-mono uppercase tracking-wider`}
                value={code}
                maxLength={30}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                autoFocus={!promo}
              />
              {!promo && (
                <button type="button" onClick={() => setCode(generatePromoCode())} className={`${BTN_SECONDARY} shrink-0`}>
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Generate
                </button>
              )}
            </div>
          )}
        </Field>

        <Field label="Discount type">
          {(id) => (
            <select id={id} className={INPUT} value={discountType} onChange={(e) => setDiscountType(e.target.value)}>
              {PROMO_TYPES.map((type) => <option key={type.id} value={type.id}>{type.label}</option>)}
            </select>
          )}
        </Field>
        <Field label={discountType === 'percent' ? 'Percent off' : 'Amount off per order (ZAR)'}>
          {(id) => (
            <input
              id={id}
              inputMode="decimal"
              className={`${INPUT} tabular-nums`}
              value={discountInput}
              onChange={(e) => setDiscountInput(e.target.value)}
            />
          )}
        </Field>

        <div className="sm:col-span-2 rounded-xl border border-white/[0.06] bg-black/20 px-4 py-3 text-sm tabular-nums">
          <p className="text-xs text-[#8A8F98]">Preview on a {formatCents(PREVIEW_PRICE_CENTS)} ticket</p>
          <p className="mt-1 text-white">
            {previewDiscount == null
              ? 'Enter a discount to see the price.'
              : <>Buyer pays <span className="font-semibold">{formatCents(PREVIEW_PRICE_CENTS - previewDiscount)}</span> <span className="text-zinc-500">(saves {formatCents(previewDiscount)})</span></>}
          </p>
        </div>

        <Field label="Applies to" className="sm:col-span-2" hint="Leave all unticked to apply to every ticket tier.">
          {() => (
            <div className="flex flex-wrap gap-2">
              {tiers.length === 0 && <p className="text-sm text-[#8A8F98]">No ticket tiers yet. The code will apply to all tiers.</p>}
              {tiers.map((tier) => {
                const selected = tierIds.includes(tier.id)
                return (
                  <button
                    key={tier.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleTier(tier.id)}
                    className={`rounded-full border px-3 py-1.5 text-xs transition ${
                      selected ? 'border-violet-400/60 bg-violet-500/20 text-white' : 'border-white/[0.08] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {tier.displayName ?? tier.name}
                  </button>
                )
              })}
            </div>
          )}
        </Field>

        <Field label="Minimum tickets" hint="Tickets that must be in the order for the code to work.">
          {(id) => <input id={id} inputMode="numeric" className={`${INPUT} tabular-nums`} value={minTickets} onChange={(e) => setMinTickets(e.target.value.replace(/\D/g, ''))} />}
        </Field>
        <Field label="Total usage limit" hint="Blank means unlimited.">
          {(id) => <input id={id} inputMode="numeric" placeholder="Unlimited" className={`${INPUT} tabular-nums`} value={maxRedemptions} onChange={(e) => setMaxRedemptions(e.target.value.replace(/\D/g, ''))} />}
        </Field>
        <Field label="Uses per buyer email" hint="Blank means unlimited.">
          {(id) => <input id={id} inputMode="numeric" placeholder="Unlimited" className={`${INPUT} tabular-nums`} value={perEmailLimit} onChange={(e) => setPerEmailLimit(e.target.value.replace(/\D/g, ''))} />}
        </Field>
        <div />
        <Field label="Starts" hint="Optional. Local time.">
          {(id) => <input id={id} type="datetime-local" className={INPUT} value={validFrom} onChange={(e) => setValidFrom(e.target.value)} />}
        </Field>
        <Field label="Ends" hint="Optional. Local time.">
          {(id) => <input id={id} type="datetime-local" className={INPUT} value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />}
        </Field>

        <Field label="Internal note (optional)" className="sm:col-span-2">
          {(id) => <textarea id={id} rows={2} className={INPUT} value={internalNote} onChange={(e) => setInternalNote(e.target.value)} placeholder="For example: influencer partner, Q3 campaign" />}
        </Field>
        <div className="sm:col-span-2">
          <Toggle checked={isActive} onChange={setIsActive} label="Code active" description="Paused codes are rejected at checkout." />
        </div>
        {error && <div className="sm:col-span-2"><ErrorNote>{error}</ErrorNote></div>}
      </form>
    </Modal>
  )
}

export default function PromoCodesPage({ event, ctaSignal }) {
  const { currentUser } = useAuth()
  const userId = currentUser?.id
  const [promos, setPromos] = useState([])
  const [tiers, setTiers] = useState([])
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [editing, setEditing] = useState(null)
  const [copied, setCopied] = useState(null)
  const seenSignal = useRef(ctaSignal)

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchPromoCodes(event.id), fetchTiers(event.id), fetchOrders(event.id)])
      .then(([promoRows, tierRows, orderRows]) => {
        if (cancelled) return
        setPromos(promoRows)
        setTiers(tierRows)
        setOrders(orderRows)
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

  // Usage is counted from paid, non-test orders so preview checkouts do not inflate KPIs.
  const usageById = useMemo(() => {
    const map = new Map()
    for (const order of orders) {
      if (!order.promoCodeId || order.status !== 'paid' || order.isTest) continue
      const current = map.get(order.promoCodeId) ?? { orders: 0, discountCents: 0 }
      current.orders += 1
      current.discountCents += order.discountCents
      map.set(order.promoCodeId, current)
    }
    return map
  }, [orders])

  const statusById = useMemo(() => {
    const now = Date.now()
    return new Map(promos.map((promo) => [promo.id, promoStatus(promo, now)]))
  }, [promos])

  const visible = promos.filter((promo) => {
    if (statusFilter !== 'all' && statusById.get(promo.id)?.id !== statusFilter) return false
    const needle = query.trim().toUpperCase()
    return !needle || promo.code.includes(needle)
  })

  const kpis = useMemo(() => {
    const active = promos.filter((promo) => statusById.get(promo.id)?.id === 'live').length
    let redemptions = 0
    let discountCents = 0
    for (const usage of usageById.values()) {
      redemptions += usage.orders
      discountCents += usage.discountCents
    }
    return { active, total: promos.length, redemptions, discountCents }
  }, [promos, statusById, usageById])

  const handleSaved = (saved, isNew) => {
    setPromos((current) => (isNew ? [saved, ...current] : current.map((item) => (item.id === saved.id ? saved : item))))
    setEditing(null)
  }

  const togglePaused = async (promo) => {
    try {
      const saved = await savePromoCode(userId, event.id, { ...promo, isActive: !promo.isActive })
      setPromos((current) => current.map((item) => (item.id === saved.id ? saved : item)))
    } catch (err) {
      setError(err.message)
    }
  }

  const handleDelete = async (promo) => {
    try {
      await deletePromoCode(promo.id)
      setPromos((current) => current.filter((item) => item.id !== promo.id))
    } catch (err) {
      setError(err.message)
    }
  }

  const copy = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(key)
      setTimeout(() => setCopied((current) => (current === key ? null : current)), 1500)
    } catch {
      setError('Could not copy to the clipboard. Select the text and copy it manually.')
    }
  }

  const tierNames = (promo) => {
    if (!promo.tierIds.length) return 'All tiers'
    return tiers.filter((tier) => promo.tierIds.includes(tier.id)).map((tier) => tier.displayName ?? tier.name).join(', ') || 'All tiers'
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <div className={`${PANEL} p-5`}>
          <p className="text-xs text-[#8A8F98]">Active codes</p>
          <p className="mt-2 text-2xl font-semibold text-white tabular-nums">{kpis.active} <span className="text-sm font-normal text-zinc-500">of {kpis.total}</span></p>
        </div>
        <div className={`${PANEL} p-5`}>
          <p className="text-xs text-[#8A8F98]">Redemptions</p>
          <p className="mt-2 text-2xl font-semibold text-white tabular-nums">{kpis.redemptions}</p>
        </div>
        <div className={`${PANEL} p-5`}>
          <p className="text-xs text-[#8A8F98]">Discounts given</p>
          <p className="mt-2 text-2xl font-semibold text-white tabular-nums">{formatCents(kpis.discountCents)}</p>
        </div>
        <div className={`${PANEL} p-5`}>
          <p className="text-xs text-[#8A8F98]">Paused or expired</p>
          <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
            {promos.filter((promo) => ['paused', 'expired'].includes(statusById.get(promo.id)?.id)).length}
          </p>
        </div>
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search codes"
            placeholder="Search codes"
            className={`${INPUT} pl-9 font-mono uppercase`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select aria-label="Filter by status" className={`${INPUT} w-auto`} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          {STATUS_FILTERS.map((filter) => <option key={filter.id} value={filter.id}>{filter.label}</option>)}
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-[#8A8F98]">Loading promo codes…</p>
      ) : promos.length === 0 ? (
        <EmptyState
          title="No promo codes yet"
          description="Create a code to offer a discount. Share the link so the code is applied automatically at checkout."
          action={
            <button type="button" onClick={() => setEditing({ isNew: true })} className={BTN_PRIMARY}>
              Create promo code
            </button>
          }
        />
      ) : (
        <div className={`${PANEL} overflow-x-auto`}>
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="text-xs text-[#8A8F98]">
              <tr className="border-b border-white/[0.06]">
                <th className="px-4 py-3 font-medium">Code</th>
                <th className="px-4 py-3 font-medium">Discount</th>
                <th className="px-4 py-3 font-medium">Applies to</th>
                <th className="px-4 py-3 font-medium">Usage</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {visible.map((promo) => {
                const status = statusById.get(promo.id)
                const usage = usageById.get(promo.id)
                return (
                  <tr key={promo.id} className="align-middle">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <code className="rounded-lg bg-black/30 px-2 py-1 font-mono text-sm tracking-wider text-white">{promo.code}</code>
                        <button type="button" onClick={() => copy(`code-${promo.id}`, promo.code)} aria-label={`Copy code ${promo.code}`} className={`${BTN_SECONDARY} px-2 py-1 text-xs`}>
                          <Copy className="h-3 w-3" aria-hidden="true" /> {copied === `code-${promo.id}` ? 'Copied' : 'Code'}
                        </button>
                        <button type="button" onClick={() => copy(`link-${promo.id}`, promoLink(event.slug, promo.code))} className={`${BTN_SECONDARY} px-2 py-1 text-xs`}>
                          <Copy className="h-3 w-3" aria-hidden="true" /> {copied === `link-${promo.id}` ? 'Copied' : 'Link'}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-white">{formatPromoDiscount(promo)}</td>
                    <td className="px-4 py-3 text-zinc-400">
                      {tierNames(promo)}
                      {promo.minTickets > 1 && <p className="text-xs text-zinc-500">Min {promo.minTickets} tickets</p>}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <p className="text-white">{usageLabel(promo)}</p>
                      {usage && <p className="text-xs text-zinc-500">{formatCents(usage.discountCents)} given</p>}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill tone={status.tone}>{status.label}</StatusPill>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button type="button" onClick={() => togglePaused(promo)} className={`${BTN_SECONDARY} px-2.5 py-1 text-xs`}>
                          {promo.isActive ? 'Pause' : 'Activate'}
                        </button>
                        <button type="button" onClick={() => setEditing(promo)} className={`${BTN_SECONDARY} px-2.5 py-1 text-xs`}>Edit</button>
                        <DeleteButton label={`the ${promo.code} code`} onConfirm={() => handleDelete(promo)} />
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {visible.length === 0 && <p className="px-4 py-6 text-center text-sm text-[#8A8F98]">No codes match these filters.</p>}
        </div>
      )}

      {editing && (
        <PromoModal
          promo={editing.isNew ? null : editing}
          eventId={event.id}
          userId={userId}
          tiers={tiers}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  )
}
