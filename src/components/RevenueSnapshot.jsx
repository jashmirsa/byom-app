import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Activity, Minus, TrendingDown, TrendingUp } from 'lucide-react'
import GlassCard from './GlassCard'
import useAnimatedNumber from '../hooks/useAnimatedNumber'
import { useBooking } from '../context/BookingContext'
import { useInvoices } from '../context/InvoiceContext'
import { ZAR_PER_USD, formatCurrencyValue } from '../lib/format'
import { REVENUE_MONTHS, buildRevenueSnapshot, excludeCancelledGigInvoices, fromZar } from '../lib/revenue'

const CURRENCIES = ['ZAR', 'USD']
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
const DRAW_ON_MOUNT = { duration: 600, stagger: 60 }
const DRAW_ON_TOGGLE = { duration: 250, stagger: 40 }
const DRAW_LIVE = { duration: 500, stagger: 0 }
const PENDING_HATCH = 'repeating-linear-gradient(135deg, rgb(255 255 255 / 0.28) 0 2px, transparent 2px 8px)'
const PAID_FILL = 'linear-gradient(to top, rgb(113 113 122), rgb(244 244 245))'

function AnimatedAmount({ zar, currency, className = '' }) {
  const value = useAnimatedNumber(fromZar(zar, currency))
  return <span className={className}>{formatCurrencyValue(value, currency)}</span>
}

function tooltipPosition(index) {
  if (index === 0) return { left: 0 }
  if (index === REVENUE_MONTHS - 1) return { right: 0 }
  return { left: `${((index + 0.5) / REVENUE_MONTHS) * 100}%`, transform: 'translateX(-50%)' }
}

export default function RevenueSnapshot({ now, currency, onCurrencyChange }) {
  const { invoices } = useInvoices()
  const { gigs } = useBooking()
  const [activeIndex, setActiveIndex] = useState(null)
  const [drawn, setDrawn] = useState(false)
  const [motion, setMotion] = useState(DRAW_ON_MOUNT)
  const cancelDraw = useRef(null)

  // Raises the bars after one paint, then switches to the live transition once the stagger finishes.
  const scheduleDraw = useCallback((config) => {
    let inner = 0
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setDrawn(true))
    })
    const settle = setTimeout(() => setMotion(DRAW_LIVE), config.duration + config.stagger * (REVENUE_MONTHS - 1) + 50)
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
      clearTimeout(settle)
    }
  }, [])

  const startDraw = useCallback(
    (config) => {
      cancelDraw.current?.()
      setDrawn(false)
      setMotion(config)
      cancelDraw.current = scheduleDraw(config)
    },
    [scheduleDraw],
  )

  const switchCurrency = (code) => {
    if (code === currency) return
    startDraw(DRAW_ON_TOGGLE)
    onCurrencyChange(code)
  }

  useEffect(() => {
    cancelDraw.current = scheduleDraw(DRAW_ON_MOUNT)
    return () => cancelDraw.current?.()
  }, [scheduleDraw])

  const snapshot = useMemo(() => buildRevenueSnapshot(excludeCancelledGigInvoices(invoices, gigs), now), [invoices, gigs, now])
  const { months, paid, pending, overdue, predicted, growth, collectedPct } = snapshot
  const hasData = predicted > 0
  const collected = useAnimatedNumber(collectedPct, 900)

  const maxStack = Math.max(1, ...months.map((month) => month.paid + month.pending))
  const barHeight = (value) => (drawn ? (value / maxStack) * 100 : 0)
  const barTransition = (index) =>
    drawn ? `height ${motion.duration}ms ${EASE} ${index * motion.stagger}ms` : 'none'

  const linePath = months
    .map((month, index) => {
      const x = ((index + 0.5) / REVENUE_MONTHS) * 100
      const y = 100 - ((month.paid + month.pending) / maxStack) * 100
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`
    })
    .join(' ')

  const active = activeIndex === null ? null : months[activeIndex]
  const GrowthIcon = growth === null ? Activity : growth > 0 ? TrendingUp : growth < 0 ? TrendingDown : Minus
  const growthLabel = growth === null ? 'Tracking live' : `${growth > 0 ? '+' : ''}${growth}% vs last month`
  const tiles = [
    ['Paid', paid],
    ['Pending', pending],
    ['Overdue', overdue],
  ]

  return (
    <GlassCard className="min-w-0">
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 pt-1 text-sm font-medium whitespace-nowrap text-white">Revenue Snapshot</h3>
        <div
          role="group"
          aria-label="Currency"
          className="flex shrink-0 rounded-full border border-white/10 bg-white/5 p-0.5 text-[11px] tabular-nums"
        >
          {CURRENCIES.map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={currency === code}
              onClick={() => switchCurrency(code)}
              className={`rounded-full px-2.5 py-1 font-medium transition ${
                currency === code ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-5 text-xs text-zinc-400">Paid revenue</p>
      <AnimatedAmount
        zar={paid}
        currency={currency}
        className="mt-1 block font-display text-2xl font-semibold text-white"
      />
      <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs text-zinc-400">
        <span>Predicted:</span>
        <AnimatedAmount zar={predicted} currency={currency} className="font-display text-sm font-semibold text-white" />
        <span className="text-zinc-500">
          +<AnimatedAmount zar={pending} currency={currency} /> from pending
        </span>
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-xs text-zinc-400">
        <GrowthIcon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        {growthLabel}
      </p>

      <div className="mt-5 grid grid-cols-1 gap-2 min-[400px]:grid-cols-3">
        {tiles.map(([label, amountZar]) => (
          <div key={label} className="min-w-0 rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
            <p className="text-[10px] tracking-wider text-zinc-500 uppercase">{label}</p>
            <AnimatedAmount
              zar={amountZar}
              currency={currency}
              className="mt-1 block truncate font-display text-xs font-semibold tabular-nums text-white"
            />
          </div>
        ))}
      </div>

      <div className="mt-6 flex items-center justify-between gap-3 text-[10px] tracking-wider whitespace-nowrap text-zinc-500 uppercase">
        <span>Last 6 months</span>
        <span>Paid + pending</span>
      </div>
      <div className="relative mt-3 h-56 sm:h-64" onMouseLeave={() => setActiveIndex(null)}>
        <div className="absolute inset-0 flex">
          {months.map((month, index) => {
            const isActive = activeIndex === index
            return (
              <button
                key={month.key}
                type="button"
                onMouseEnter={() => setActiveIndex(index)}
                onFocus={() => setActiveIndex(index)}
                onClick={() => setActiveIndex(index)}
                aria-label={`${month.label}: paid ${formatCurrencyValue(fromZar(month.paid, currency), currency)}, pending ${formatCurrencyValue(fromZar(month.pending, currency), currency)}`}
                className={`relative flex h-full flex-1 flex-col justify-end rounded-xl px-1.5 transition-opacity duration-200 focus-visible:outline-none ${
                  isActive ? 'bg-white/[0.05]' : ''
                } ${activeIndex !== null && !isActive ? 'opacity-50' : ''}`}
              >
                <span
                  className="block w-full rounded-t-md border border-b-0 border-white/25 backdrop-blur-sm"
                  style={{
                    height: `${barHeight(month.pending)}%`,
                    transition: barTransition(index),
                    backgroundImage: PENDING_HATCH,
                    backgroundColor: 'rgb(255 255 255 / 0.08)',
                    boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.6)',
                  }}
                />
                <span
                  className="block w-full rounded-b-sm"
                  style={{
                    height: `${barHeight(month.paid)}%`,
                    transition: barTransition(index),
                    background: PAID_FILL,
                  }}
                />
              </button>
            )
          })}
        </div>

        {hasData && (
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d={linePath}
              pathLength={1}
              fill="none"
              stroke="rgb(255 255 255 / 0.8)"
              strokeWidth="1.25"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              strokeDasharray="1"
              strokeDashoffset={drawn ? 0 : 1}
              style={{ transition: drawn ? 'stroke-dashoffset 900ms ease-out 200ms' : 'none' }}
            />
          </svg>
        )}

        {active && (
          <div
            role="tooltip"
            className="pointer-events-none absolute top-0 z-10 w-40 rounded-xl border border-white/10 bg-zinc-950/70 p-2.5 text-[11px] shadow-2xl backdrop-blur-xl"
            style={tooltipPosition(activeIndex)}
          >
            <p className="font-display text-[10px] font-semibold text-white">{active.label}</p>
            <dl className="mt-1.5 space-y-1">
              {[
                ['Paid', active.paid],
                ['Pending', active.pending],
                ['Predicted', active.paid + active.pending],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-2">
                  <dt className="text-zinc-400">{label}</dt>
                  <dd className="font-medium text-white">
                    {formatCurrencyValue(fromZar(value, currency), currency)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
      <div className="mt-2 flex tabular-nums">
        {months.map((month, index) => (
          <span
            key={month.key}
            className={`min-w-0 flex-1 truncate px-1.5 text-center text-[10px] transition-colors ${
              activeIndex === index ? 'text-white' : 'text-zinc-500'
            }`}
          >
            {month.label}
          </span>
        ))}
      </div>

      <div className="mt-6">
        <div className="flex items-center justify-between text-[11px] text-zinc-400">
          <span>Collected vs. Predicted</span>
          <span className="font-display text-white">{Math.round(collected)}%</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full border border-white/10 bg-white/[0.04]">
          <div
            className="revenue-shimmer h-full rounded-full bg-white/80"
            style={{ width: `${collected}%` }}
          />
        </div>
      </div>

      <p className="mt-4 text-[10px] text-zinc-500">Reference rate: R{ZAR_PER_USD.toFixed(2)} = $1</p>
    </GlassCard>
  )
}
