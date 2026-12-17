import { useId } from 'react'

export const PANEL = 'rounded-2xl border border-white/[0.08] bg-white/[0.03] shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] backdrop-blur-xl transition hover:border-white/[0.15]'
export const LABEL = 'text-xs font-medium text-[#8A8F98]'
export const INPUT =
  'w-full rounded-xl border border-white/[0.08] bg-black/30 px-3 py-2.5 text-sm text-white placeholder:text-zinc-600 outline-none transition focus:border-violet-400/60 focus:ring-2 focus:ring-violet-500/20'
export const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50'
export const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-sm font-medium text-zinc-200 transition hover:border-white/[0.15] hover:bg-white/[0.06] disabled:opacity-50'

const PILL_TONES = {
  live: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30',
  neutral: 'bg-white/[0.05] text-zinc-300 ring-white/10',
  warn: 'bg-amber-500/15 text-amber-200 ring-amber-400/30',
  muted: 'bg-zinc-500/15 text-zinc-400 ring-zinc-500/25',
}

// Emerald is reserved for Live / Confirmed / Approved states.
export function StatusPill({ tone = 'neutral', children }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${PILL_TONES[tone]}`}>
      {tone === 'live' && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />}
      {children}
    </span>
  )
}

export function PageTitle({ eyebrow, title, description, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="text-xs font-medium tracking-[0.18em] text-[#8A8F98] uppercase">{eyebrow}</p>}
        <h2 className="mt-1 text-2xl font-semibold tracking-tight break-words text-white">{title}</h2>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-[#8A8F98]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Field({ label, hint, children, className = '' }) {
  const id = useId()
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      {typeof children === 'function' ? children(id) : children}
      {hint && <p className="text-xs text-zinc-500">{hint}</p>}
    </div>
  )
}

export function Toggle({ checked, onChange, label, description }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span className="min-w-0">
        <span className="block text-sm font-medium text-white">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-[#8A8F98]">{description}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(event) => onChange(event.target.checked)} />
        <span className="h-6 w-11 rounded-full bg-white/10 ring-1 ring-white/10 transition peer-checked:bg-violet-500/80" />
        <span className="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition peer-checked:translate-x-5" />
      </span>
    </label>
  )
}

export function Sparkline({ values = [], className = 'h-8 w-24' }) {
  if (!values.length) return <div className={`${className} rounded bg-white/[0.03]`} aria-hidden="true" />
  const max = Math.max(...values, 1)
  const step = values.length > 1 ? 100 / (values.length - 1) : 100
  const points = values.map((value, index) => `${index * step},${100 - (value / max) * 90 - 5}`).join(' ')
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={className} aria-hidden="true">
      <polyline points={points} fill="none" stroke="#A78BFA" strokeWidth="3" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function ProgressRing({ value = 0, size = 56 }) {
  const radius = 22
  const circumference = 2 * Math.PI * radius
  const clamped = Math.min(Math.max(value, 0), 1)
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" aria-hidden="true" className="-rotate-90">
      <circle cx="28" cy="28" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="5" />
      <circle
        cx="28"
        cy="28"
        r={radius}
        fill="none"
        stroke="#A78BFA"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - clamped)}
      />
    </svg>
  )
}

export function EmptyState({ title, description, action }) {
  return (
    <div className={`${PANEL} flex flex-col items-center gap-3 px-6 py-12 text-center`}>
      <p className="text-sm font-medium text-white">{title}</p>
      {description && <p className="max-w-md text-sm text-[#8A8F98]">{description}</p>}
      {action}
    </div>
  )
}

export function ErrorNote({ children }) {
  if (!children) return null
  return <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{children}</p>
}

export const MICRO_TAG = 'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-medium tracking-[0.12em] whitespace-nowrap uppercase'

export function MicroTag({ children, className = 'border-white/10 bg-white/[0.04] text-zinc-300' }) {
  return <span className={`${MICRO_TAG} ${className}`}>{children}</span>
}

// Headliners get a faint champagne tint; every other role stays monochrome silver glass.
export function RoleTag({ role }) {
  const headliner = role === 'Headliner'
  return (
    <MicroTag className={headliner ? 'border-amber-100/20 bg-amber-100/[0.06] text-amber-100' : 'border-white/15 bg-white/[0.06] text-zinc-200'}>
      {role}
    </MicroTag>
  )
}

export function ConfirmTag({ confirmation }) {
  const confirmed = confirmation === 'Confirmed'
  return (
    <MicroTag>
      <span
        aria-hidden="true"
        className={`h-[5px] w-[5px] rounded-full ${confirmed ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]' : 'bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.7)]'}`}
      />
      {confirmation}
    </MicroTag>
  )
}
