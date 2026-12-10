import { Download, Pencil, Trash2 } from 'lucide-react'
import { formatInvoiceDate, formatInvoiceMoney, getEffectiveStatus } from '../lib/invoices'
import { startOfToday, toIsoDate } from '../lib/format'
import { useInvoices } from '../context/InvoiceContext'
import { useToast } from '../context/ToastContext'
import GlassCard from './GlassCard'

const STATUS_CLASSES = {
  Paid: 'border-white/30 bg-white/10 text-white',
  Pending: 'border-white/15 bg-white/[0.04] text-zinc-300',
  Overdue: 'border-white/40 bg-white text-zinc-950',
}

// Lists saved invoices with status, actions, and optional status filter.
export default function RecentInvoices({ filter = 'All', onOpen, onDownload, limit }) {
  const { invoices, setInvoiceStatus, deleteInvoice } = useInvoices()
  const { notify } = useToast()
  const todayIso = toIsoDate(startOfToday())

  const rows = invoices
    .map((invoice) => ({ invoice, status: getEffectiveStatus(invoice, todayIso) }))
    .filter(({ status }) => filter === 'All' || status === filter)
    .slice(0, limit ?? invoices.length)

  if (rows.length === 0) {
    return (
      <GlassCard className="p-8 text-center text-sm text-zinc-400">
        {invoices.length === 0 ? 'No invoices yet. Create your first one to see it here.' : `No ${filter.toLowerCase()} invoices.`}
      </GlassCard>
    )
  }

  return (
    <ul className="flex flex-col gap-3">
      {rows.map(({ invoice, status }) => (
        <li key={invoice.id}>
          <GlassCard className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
            <div className="flex min-w-0 flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-white">{invoice.number}</span>
                <span className={`rounded-full border px-2 py-0.5 text-[11px] ${STATUS_CLASSES[status]}`}>{status}</span>
              </div>
              <p className="truncate text-xs text-zinc-400">
                {invoice.client.name || 'Client'} · due {formatInvoiceDate(invoice.dueDate)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-2 font-display text-sm font-semibold text-white">
                {formatInvoiceMoney(invoice.total, invoice.currency)}
              </span>
              <label className="sr-only" htmlFor={`status-${invoice.id}`}>
                Status for {invoice.number}
              </label>
              <select
                id={`status-${invoice.id}`}
                value={invoice.status}
                onChange={async (event) => {
                  const result = await setInvoiceStatus(invoice.id, event.target.value)
                  if (!result.ok) notify(`Status not saved: ${result.error}`, 'error')
                }}
                className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-200 transition focus:border-white/50 focus:outline-none focus:ring-2 focus:ring-white/25"
              >
                <option value="Pending">Pending</option>
                <option value="Paid">Paid</option>
              </select>
              {onOpen && (
                <button
                  type="button"
                  onClick={() => onOpen(invoice)}
                  aria-label={`Open ${invoice.number}`}
                  className="rounded-full border border-white/10 p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"
                >
                  <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
              {onDownload && (
                <button
                  type="button"
                  onClick={() => onDownload(invoice)}
                  aria-label={`Download ${invoice.number}`}
                  className="rounded-full border border-white/10 p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"
                >
                  <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  const result = await deleteInvoice(invoice.id)
                  if (!result.ok) {
                    notify(`Delete failed: ${result.error}`, 'error')
                    return
                  }
                  notify(`${invoice.number} deleted.`, 'success')
                }}
                aria-label={`Delete ${invoice.number}`}
                className="rounded-full border border-white/10 p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"
              >
                <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </GlassCard>
        </li>
      ))}
    </ul>
  )
}
