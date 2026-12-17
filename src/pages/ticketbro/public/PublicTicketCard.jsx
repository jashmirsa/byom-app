import { Lock, Minus, Plus, Ticket } from 'lucide-react'
import { formatCents, phaseStatus, tierStatus, withPhase } from '../../../lib/ticketbro/money'
import { BTN_SECONDARY, INPUT, MicroTag } from '../components/TicketBroUi'

const DAY_MS = 86_400_000

const remainingFor = (tier, soldCount) => (tier.quantityCap == null ? null : Math.max(0, tier.quantityCap - soldCount))

function formatUnlockLabel(iso) {
  const date = new Date(iso)
  const day = date.toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short' })
  const time = date.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })
  return `${day} • ${time}`
}

function formatCountdown(ms) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const pad = (value) => String(value).padStart(2, '0')
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`
}

const STATUS_TAG = {
  Active: { label: 'On sale', className: 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300' },
  Upcoming: { label: 'Locked', className: 'border-white/10 bg-white/[0.03] text-zinc-400' },
  'Sold out': { label: 'Sold out', className: 'border-amber-300/25 bg-amber-400/10 text-amber-200' },
  'Sales ended': { label: 'Ended', className: 'border-white/10 bg-white/[0.03] text-zinc-500' },
}

function TierRow({ tier, sold, now, quantity, maxFor, onQuantity }) {
  // Variations inherit the phase schedule and visibility when their own window is blank.
  const eff = withPhase(tier, tier.phase)
  const status = tierStatus(eff, sold, new Date(now))
  const remaining = remainingFor(tier, sold)
  const locked = status === 'Upcoming'
  const selectable = status === 'Active' && maxFor(tier) > 0
  const untilOpen = locked ? new Date(eff.salesStart).getTime() - now : 0
  const tag = STATUS_TAG[status] ?? STATUS_TAG.Active
  const label = tier.phase ? `${tier.phase.name} · ${tier.name}` : tier.name

  let detail = remaining == null ? 'Unlimited' : `${remaining} left`
  if (locked) {
    detail = untilOpen < DAY_MS ? `Opens in ${formatCountdown(untilOpen)}` : `Opens ${formatUnlockLabel(eff.salesStart)}`
  } else if (!selectable) {
    detail = status === 'Sales ended' ? 'Sales closed' : 'No tickets left'
  }

  const surface = locked || !selectable
    ? 'border-white/[0.05] bg-white/[0.015] opacity-75'
    : quantity > 0
      ? 'border-white/25 bg-white/[0.06]'
      : 'border-white/[0.07] bg-white/[0.025] hover:border-white/[0.15]'

  return (
    <li className={`rounded-xl border p-3.5 transition-colors ${surface}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <Ticket className={`mt-1 h-4 w-4 shrink-0 ${status === 'Active' ? 'text-white/90' : 'text-white/35'}`} aria-hidden="true" />
          <div className="min-w-0 space-y-1">
            <p className="flex items-center gap-1.5 truncate text-sm font-medium text-white">
              {tier.name}
              {locked && <Lock className="h-3 w-3 shrink-0 text-zinc-400" aria-label="Locked" />}
            </p>
            <p className={`text-[11px] tabular-nums ${locked ? 'text-zinc-400' : 'text-zinc-500'}`}>
              {locked ? detail : status === 'Active' ? `On sale • ${detail}` : detail}
            </p>
            {tier.description && <p className="text-[11px] text-zinc-400">{tier.description}</p>}
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          <p className="text-sm font-semibold text-white tabular-nums">{formatCents(tier.priceCents)}</p>
          {selectable ? (
            <div className="inline-flex items-center rounded-lg border border-white/12 bg-black/40">
              <button
                type="button"
                aria-label={`Remove one ${label}`}
                disabled={quantity === 0}
                onClick={() => onQuantity(tier, quantity - 1)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-l-lg text-zinc-300 transition hover:bg-white/[0.08] disabled:opacity-30"
              >
                <Minus className="h-3 w-3" aria-hidden="true" />
              </button>
              <span className="w-7 text-center text-sm font-medium text-white tabular-nums">{quantity}</span>
              <button
                type="button"
                aria-label={`Add one ${label}`}
                disabled={quantity >= maxFor(tier)}
                onClick={() => onQuantity(tier, quantity + 1)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-r-lg text-zinc-300 transition hover:bg-white/[0.08] disabled:opacity-30"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <MicroTag className={tag.className}>{tag.label}</MicroTag>
          )}
        </div>
      </div>
    </li>
  )
}

export default function PublicTicketCard({
  startLabel,
  tiers,
  soldCounts,
  now,
  quantities,
  maxFor,
  onQuantity,
  lines,
  quote,
  quoteError,
  promo,
  onTogglePromo,
  onPromoInput,
  onApplyPromo,
  onRemovePromo,
  onCheckout,
}) {
  const localSubtotal = lines.reduce((sum, line) => sum + line.tier.priceCents * line.quantity, 0)
  const discountCents = quote?.discountCents ?? 0
  const feeCents = quote?.feeCents ?? 0
  const totalCents = quote?.totalCents ?? localSubtotal
  const nowDate = new Date(now)
  const fromCents = tiers.length > 0 ? Math.min(...tiers.map((tier) => tier.priceCents)) : null
  const totalQuantity = lines.reduce((sum, line) => sum + line.quantity, 0)

  const rowProps = (tier) => ({
    tier,
    now,
    sold: soldCounts[tier.id] ?? 0,
    quantity: quantities[tier.id] ?? 0,
    maxFor,
    onQuantity,
  })
  const listItems = []
  const renderedPhases = new Set()
  for (const tier of tiers) {
    if (!tier.phase) {
      listItems.push(<TierRow key={tier.id} {...rowProps(tier)} />)
      continue
    }
    if (renderedPhases.has(tier.phaseId)) continue
    renderedPhases.add(tier.phaseId)
    const variations = tiers.filter((item) => item.phaseId === tier.phaseId)
    const status = phaseStatus(tier.phase, variations, soldCounts, nowDate)
    const tag = STATUS_TAG[status] ?? STATUS_TAG.Active
    const prices = variations.map((item) => item.priceCents)
    const minPrice = Math.min(...prices)
    const priceLabel = Math.max(...prices) === minPrice ? formatCents(minPrice) : `From ${formatCents(minPrice)}`
    listItems.push(
      <li key={`phase-${tier.phaseId}`} className="space-y-2 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
        <div className="flex items-start justify-between gap-3 px-1">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{tier.phase.name}</p>
            {tier.phase.description && <p className="text-xs text-zinc-400">{tier.phase.description}</p>}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <p className="text-sm font-semibold text-white tabular-nums">{priceLabel}</p>
            <MicroTag className={tag.className}>{tag.label}</MicroTag>
          </div>
        </div>
        <ul className="space-y-2">
          {variations.map((item) => (
            <TierRow key={item.id} {...rowProps(item)} />
          ))}
        </ul>
      </li>,
    )
  }

  return (
    <aside className="overflow-hidden rounded-2xl border border-white/[0.15] bg-gradient-to-b from-white/[0.06] to-white/[0.025] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_20px_60px_rgba(0,0,0,0.6)] backdrop-blur-2xl">
      <header className="flex items-center justify-between gap-3 border-b border-dashed border-white/[0.12] px-4 py-3">
        <div className="min-w-0">
          <p className="text-[10px] font-medium tracking-[0.18em] text-zinc-500 uppercase">Tickets</p>
          {startLabel && <p className="truncate text-xs text-zinc-400">{startLabel}</p>}
        </div>
        {fromCents != null && (
          <p className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-zinc-400">
            From <span className="font-semibold text-white tabular-nums">{formatCents(fromCents)}</span>
          </p>
        )}
      </header>

      <div className="space-y-3 p-4">
        {tiers.length === 0 && <p className="px-2 py-4 text-sm text-zinc-500">No tickets are on sale yet.</p>}
        <ul className="space-y-2">{listItems}</ul>

        <div className="space-y-2 px-2">
          {promo.staged && !promo.applied && (
            <p className="rounded-xl border border-violet-400/25 bg-violet-500/10 px-3 py-2 text-xs text-violet-200">
              Code <span className="font-semibold tracking-wider text-white">{promo.staged}</span>{' '}
              {promo.busy ? 'checking…' : 'ready — select tickets to apply'}
            </p>
          )}
          {promo.applied ? (
            <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-black/30 px-3 py-2 text-xs text-zinc-300">
              <span>
                <span className="font-semibold tracking-wider text-white">{promo.applied}</span>
                {discountCents > 0 && <> · −{formatCents(discountCents)}</>}
              </span>
              <button type="button" onClick={onRemovePromo} className="text-zinc-400 hover:text-white">
                Remove
              </button>
            </div>
          ) : promo.open ? (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                onApplyPromo()
              }}
            >
              <input
                aria-label="Promo code"
                className={`${INPUT} py-2 text-xs uppercase`}
                placeholder="Promo code"
                value={promo.input}
                onChange={(e) => onPromoInput(e.target.value.toUpperCase())}
              />
              <button type="submit" disabled={promo.busy || !promo.input.trim() || lines.length === 0} className={`${BTN_SECONDARY} px-3 py-2 text-xs`}>
                {promo.busy ? 'Checking…' : 'Apply'}
              </button>
            </form>
          ) : (
            <button type="button" onClick={onTogglePromo} className="text-xs font-medium text-violet-300 hover:text-violet-200">
              + Have a promo code?
            </button>
          )}
          {promo.error && <p role="alert" className="text-xs text-rose-300">{promo.error}</p>}
          {quoteError && <p role="alert" className="text-xs text-rose-300">{quoteError}</p>}
        </div>

        <div className="space-y-3 border-t border-dashed border-white/[0.12] pt-3">
          {lines.length > 0 && (
            <div className="space-y-1.5 text-sm">
              {discountCents > 0 ? (
                <div className="flex justify-between text-emerald-300">
                  <span>Promo discount</span>
                  <span className="tabular-nums">−{formatCents(discountCents)}</span>
                </div>
              ) : (
                <div className="text-zinc-400">
                  {totalQuantity} {totalQuantity === 1 ? 'ticket' : 'tickets'} selected
                </div>
              )}
              {feeCents > 0 && (
                <div className="flex justify-between text-zinc-400">
                  <span>Processing fee</span>
                  <span className="tabular-nums">{formatCents(feeCents)}</span>
                </div>
              )}
              <div className="flex items-baseline justify-between pt-1 text-white">
                <span className="font-medium">Total</span>
                <span className="text-lg font-semibold tabular-nums">{formatCents(totalCents)}</span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onCheckout}
            disabled={lines.length === 0 || !quote}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white text-sm font-semibold text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-white/[0.06] disabled:text-zinc-500"
          >
            <Ticket className="h-4 w-4" aria-hidden="true" />
            {lines.length > 0 ? `Continue to Checkout • ${formatCents(totalCents)}` : 'Select tickets to continue'}
          </button>
        </div>
      </div>
    </aside>
  )
}
