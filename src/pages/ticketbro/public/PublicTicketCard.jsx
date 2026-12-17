import { Lock, Minus, Plus, Ticket } from 'lucide-react'
import { formatCents, tierStatus } from '../../../lib/ticketbro/money'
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

function TierRow({ tier, status, sold, now, quantity, maxFor, onQuantity }) {
  const remaining = remainingFor(tier, sold)
  const locked = status === 'Upcoming'
  const selectable = status === 'Active' && maxFor(tier) > 0
  const untilOpen = locked ? new Date(tier.salesStart).getTime() - now : 0
  const tag = STATUS_TAG[status] ?? STATUS_TAG.Active

  let detail = remaining == null ? 'Unlimited' : `${remaining} left`
  if (locked) {
    detail = untilOpen < DAY_MS ? `Opens in ${formatCountdown(untilOpen)}` : `Opens ${formatUnlockLabel(tier.salesStart)}`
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
          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: tier.color }} aria-hidden="true" />
          <div className="min-w-0 space-y-1">
            <p className="flex items-center gap-1.5 truncate text-sm font-medium text-white">
              {tier.name}
              {locked && <Lock className="h-3 w-3 shrink-0 text-zinc-400" aria-label="Locked" />}
            </p>
            <p className={`text-[11px] tabular-nums ${locked ? 'text-zinc-400' : 'text-zinc-500'}`}>
              {locked ? detail : status === 'Active' ? `On sale • ${detail}` : detail}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          <p className="text-sm font-semibold text-white tabular-nums">{formatCents(tier.priceCents)}</p>
          {selectable ? (
            <div className="inline-flex items-center rounded-lg border border-white/12 bg-black/40">
              <button
                type="button"
                aria-label={`Remove one ${tier.name}`}
                disabled={quantity === 0}
                onClick={() => onQuantity(tier, quantity - 1)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-l-lg text-zinc-300 transition hover:bg-white/[0.08] disabled:opacity-30"
              >
                <Minus className="h-3 w-3" aria-hidden="true" />
              </button>
              <span className="w-7 text-center text-sm font-medium text-white tabular-nums">{quantity}</span>
              <button
                type="button"
                aria-label={`Add one ${tier.name}`}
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
  const subtotalCents = quote?.subtotalCents ?? localSubtotal
  const discountCents = quote?.discountCents ?? 0
  const totalCents = quote?.totalCents ?? localSubtotal
  const nowDate = new Date(now)
  const fromCents = tiers.length > 0 ? Math.min(...tiers.map((tier) => tier.priceCents)) : null
  const totalQuantity = lines.reduce((sum, line) => sum + line.quantity, 0)

  return (
    <aside className="overflow-hidden rounded-2xl border border-white/[0.09] bg-white/[0.03] shadow-[0_20px_60px_rgba(0,0,0,0.55)]     backdrop-blur-2xl">
      <header className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3">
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
        <ul className="space-y-2">
          {tiers.map((tier) => {
            const sold = soldCounts[tier.id] ?? 0
            return (
              <TierRow
                key={tier.id}
                tier={tier}
                status={tierStatus(tier, sold, nowDate)}
                sold={sold}
                now={now}
                quantity={quantities[tier.id] ?? 0}
                maxFor={maxFor}
                onQuantity={onQuantity}
              />
            )
          })}
        </ul>

        <div className="space-y-2 px-2">
          {promo.applied ? (
            <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-black/30 px-3 py-2 text-xs text-zinc-300">
              <span>
                Promo <span className="font-semibold tracking-wider text-white">{promo.applied}</span> applied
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
                onChange={(e) => onPromoInput(e.target.value)}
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

        <div className="space-y-3 border-t border-white/[0.06] pt-3">
          {lines.length > 0 && (
            <div className="space-y-1.5 text-sm">
              {discountCents > 0 ? (
                <>
                  <div className="flex justify-between text-zinc-400">
                    <span>Subtotal</span>
                    <span className="tabular-nums">{formatCents(subtotalCents)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-300">
                    <span>Promo discount</span>
                    <span className="tabular-nums">−{formatCents(discountCents)}</span>
                  </div>
                </>
              ) : (
                <div className="text-zinc-400">
                  {totalQuantity} {totalQuantity === 1 ? 'ticket' : 'tickets'} selected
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
