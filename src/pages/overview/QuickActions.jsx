import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CircleCheck, FileSignature, Plus, RotateCcw, TriangleAlert } from 'lucide-react'
import GlassCard from '../../components/GlassCard'
import PageHeader from '../../components/PageHeader'
import { useAccount } from '../../context/AccountContext'
import { useInvoices } from '../../context/InvoiceContext'
import { initialAlerts } from '../../data/mockData'
import { formatMoney, startOfToday, toIsoDate } from '../../lib/format'
import { buildInvoiceAlerts } from '../../lib/invoices'

const SEVERITY_STYLES = {
  high: 'border-white/25',
  medium: 'border-white/15',
  low: 'border-white/10',
}

export default function QuickActions() {
  const { isDJ } = useAccount()
  const roleKey = isDJ ? 'dj' : 'influencer'
  const { invoices } = useInvoices()
  const [resolvedIds, setResolvedIds] = useState([])
  const today = startOfToday()
  const todayIso = toIsoDate(today)
  // Invoice alerts derive from invoice state; only the resolved flag is kept locally.
  const alerts = [...buildInvoiceAlerts(invoices, today, todayIso), ...initialAlerts].map((alert) => ({
    ...alert,
    resolved: resolvedIds.includes(alert.id),
  }))

  const primaryAction = isDJ
    ? { label: 'Add New Gig', to: '/booking/add-gig' }
    : { label: 'New Brand Deal', to: '/networking/draft-pitch' }

  const quickActions = [
    { label: 'Create Invoice', to: '/invoices/create' },
    { label: 'Upload Press Media', to: '/media/upload-press' },
    ...(isDJ ? [{ label: 'Upload Mix', to: '/media/upload-mixes' }] : []),
  ]

  const visibleAlerts = alerts.filter((alert) => alert.roles.includes(roleKey))
  const openAlerts = visibleAlerts.filter((alert) => !alert.resolved)
  const resolvedAlerts = visibleAlerts.filter((alert) => alert.resolved)

  const setResolved = (id, resolved) => {
    setResolvedIds((current) => {
      if (resolved) return current.includes(id) ? current : [...current, id]
      return current.filter((item) => item !== id)
    })
  }

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title="Quick Actions & Alerts"
        description="Start common tasks in one tap and clear the items that need your attention."
      />

      <div className="mb-8 flex flex-wrap gap-3">
        <Link
          to={primaryAction.to}
          className="glass glass-glow inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-medium text-white transition hover:bg-white/10"
        >
          <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          {primaryAction.label}
        </Link>
        {quickActions.map((action) => (
          <Link
            key={action.to}
            to={action.to}
            className="glass inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-medium text-zinc-200 transition hover:bg-white/10 hover:text-white"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            {action.label}
          </Link>
        ))}
      </div>

      <GlassCard>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-white">Alerts</h3>
          <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-zinc-300">
            {openAlerts.length} open
          </span>
        </div>

        {openAlerts.length === 0 ? (
          <div className="mt-6 flex flex-col items-center gap-2 py-8 text-center">
            <CircleCheck className="h-8 w-8 text-zinc-300" strokeWidth={1.5} aria-hidden="true" />
            <p className="text-sm text-white">All clear</p>
            <p className="text-xs text-zinc-400">No overdue invoices or contract reminders right now.</p>
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {openAlerts.map((alert) => {
              const Icon = alert.kind === 'invoice' ? TriangleAlert : FileSignature
              return (
                <li
                  key={alert.id}
                  className={`flex flex-col gap-3 rounded-2xl border bg-white/[0.03] p-4 sm:flex-row sm:items-center ${SEVERITY_STYLES[alert.severity]}`}
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5">
                    <Icon className="h-5 w-5 text-zinc-200" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white">{alert.title}</p>
                    <p className="text-xs text-zinc-400">
                      {alert.detail}
                      {alert.amount ? ` · ${formatMoney(alert.amount)}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Link
                      to={alert.actionTo}
                      className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-zinc-200 transition hover:bg-white/10 hover:text-white"
                    >
                      {alert.actionLabel}
                    </Link>
                    <button
                      type="button"
                      onClick={() => setResolved(alert.id, true)}
                      className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs text-white transition hover:bg-white/15"
                    >
                      <CircleCheck className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                      Resolve
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        {resolvedAlerts.length > 0 && (
          <div className="mt-6 border-t border-white/10 pt-4">
            <p className="mb-3 text-xs tracking-wider text-zinc-500 uppercase">Resolved</p>
            <ul className="space-y-2">
              {resolvedAlerts.map((alert) => (
                <li
                  key={alert.id}
                  className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm text-zinc-500"
                >
                  <span className="truncate line-through">{alert.title}</span>
                  <button
                    type="button"
                    onClick={() => setResolved(alert.id, false)}
                    className="flex shrink-0 items-center gap-1.5 text-xs text-zinc-300 transition hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Restore
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </GlassCard>
    </>
  )
}
