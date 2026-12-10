import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import ByomTipPill from '../../components/ByomTipPill'
import { getGuideHref } from '../../data/helpGuidesData'
import { Check, Download, Eye, Files, Plus, Search, Trash2, X } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import GlassCard from '../../components/GlassCard'
import Segmented from '../../components/Segmented'
import Modal from '../../components/Modal'
import { InvoicePreview } from '../../components/InvoicePreview'
import { useInvoices } from '../../context/InvoiceContext'
import { useAccount } from '../../context/AccountContext'
import { useAdmin } from '../../context/AdminContext'
import { useToast } from '../../context/ToastContext'
import { downloadInvoicePdf } from '../../lib/invoicePdf'
import { resolveInvoiceDetails } from '../../lib/brandLogo'
import {
  INVOICE_STATUSES,
  formatInvoiceDate,
  formatInvoiceMoney,
  getEffectiveStatus,
  getInvoiceSubject,
} from '../../lib/invoices'
import { formatMoney, startOfToday, toIsoDate, toZar } from '../../lib/format'
import { BUTTON_PRIMARY, FIELD_INPUT } from '../../lib/classes'

const SORT_OPTIONS = [
  { value: 'date-desc', label: 'Date: Newest First' },
  { value: 'date-asc', label: 'Date: Oldest First' },
  { value: 'subject-asc', label: 'Subject: A–Z' },
  { value: 'subject-desc', label: 'Subject: Z–A' },
]

const SUMMARY_KEYS = ['All', 'Paid', 'Pending', 'Overdue']
// Unpaid = Pending or Overdue. Reached from the Home Deposits pending card via ?filter=Unpaid.
const FILTER_OPTIONS = ['All', 'Unpaid', 'Pending', 'Paid', 'Overdue']
const PREVIEW_LABELS = { Paid: 'Mark as Paid', Pending: 'Pending', Overdue: 'Overdue' }
const ICON_BUTTON = 'rounded-full border border-white/10 p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white'
const PILL_ACTIVE = 'bg-white text-zinc-950'
const PILL_IDLE = 'border border-white/15 text-zinc-300 hover:bg-white/10 hover:text-white'

function compareInvoices(a, b, sort) {
  if (sort.startsWith('subject')) {
    const result = getInvoiceSubject(a).localeCompare(getInvoiceSubject(b), undefined, { sensitivity: 'base', numeric: true })
    return sort === 'subject-asc' ? result : -result
  }
  const result = (a.issueDate ?? '').localeCompare(b.issueDate ?? '') || (a.createdAt ?? '').localeCompare(b.createdAt ?? '')
  return sort === 'date-asc' ? result : -result
}

function RowActions({ invoice, confirming, onView, onDownload, onRequestDelete, onConfirmDelete, onCancelDelete }) {
  if (confirming) {
    return (
      <div className="flex items-center justify-end gap-2">
        <span className="text-xs text-zinc-300">Delete?</span>
        <button type="button" onClick={onConfirmDelete} aria-label={`Confirm delete ${invoice.number}`} className={ICON_BUTTON}>
          <Check className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
        <button type="button" onClick={onCancelDelete} aria-label={`Cancel delete ${invoice.number}`} className={ICON_BUTTON}>
          <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    )
  }
  return (
    <div className="flex items-center justify-end gap-2">
      <button type="button" onClick={onView} aria-label={`View ${invoice.number}`} className={ICON_BUTTON}>
        <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      </button>
      <button type="button" onClick={onDownload} aria-label={`Download ${invoice.number}`} className={ICON_BUTTON}>
        <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      </button>
      <button type="button" onClick={onRequestDelete} aria-label={`Delete ${invoice.number}`} className={ICON_BUTTON}>
        <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  )
}

export default function MyInvoices() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { details, templates, invoices, setInvoiceStatus, deleteInvoice } = useInvoices()
  const { brandKit } = useAccount()
  const { settings } = useAdmin()
  const { notify } = useToast()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState(() => (searchParams.get('filter') === 'Unpaid' ? 'Unpaid' : 'All'))
  const [sort, setSort] = useState('date-desc')
  const [previewId, setPreviewId] = useState(null)
  const [confirmId, setConfirmId] = useState(null)
  const todayIso = toIsoDate(startOfToday())
  const liveDetails = useMemo(() => resolveInvoiceDetails(details, brandKit.logo), [details, brandKit.logo])

  const templateFor = (invoice) => templates.find((item) => item.id === invoice.templateId) ?? templates[0]

  const summary = useMemo(() => {
    const totals = {
      All: { count: 0, zar: 0 },
      Paid: { count: 0, zar: 0 },
      Pending: { count: 0, zar: 0 },
      Overdue: { count: 0, zar: 0 },
    }
    invoices.forEach((invoice) => {
      const status = getEffectiveStatus(invoice, todayIso)
      const zar = toZar(invoice.total, invoice.currency)
      totals.All.count += 1
      totals.All.zar += zar
      totals[status].count += 1
      totals[status].zar += zar
    })
    return totals
  }, [invoices, todayIso])

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase()
    return invoices
      .map((invoice) => ({ invoice, status: getEffectiveStatus(invoice, todayIso) }))
      .filter(({ invoice, status }) => {
        const matchesFilter = filter === 'All' || (filter === 'Unpaid' ? status !== 'Paid' : status === filter)
        if (!matchesFilter) return false
        if (!term) return true
        return [getInvoiceSubject(invoice), invoice.client.name, invoice.number].some((value) => value?.toLowerCase().includes(term))
      })
      .sort((a, b) => compareInvoices(a.invoice, b.invoice, sort))
  }, [invoices, query, filter, sort, todayIso])

  const previewing = invoices.find((invoice) => invoice.id === previewId) ?? null

  const handleStatus = async (invoice, status) => {
    const result = await setInvoiceStatus(invoice.id, status)
    if (!result.ok) {
      notify(`Status not saved: ${result.error}`, 'error')
      return
    }
    notify(`${invoice.number} marked ${status}.`)
  }

  const handleDelete = async (invoice) => {
    const result = await deleteInvoice(invoice.id)
    if (!result.ok) {
      notify(`Delete failed: ${result.error}`, 'error')
      return
    }
    setConfirmId(null)
    if (previewId === invoice.id) setPreviewId(null)
    notify(`${invoice.number} deleted.`)
  }

  const handleDownload = async (invoice) => {
    if (!settings.toggles.pdfExports) {
      notify('PDF exports are paused by Pianoland.', 'info')
      return
    }
    try {
      await downloadInvoicePdf({ record: invoice, details: liveDetails, template: templateFor(invoice) })
    } catch {
      notify('Could not generate the PDF. Please try again.', 'error')
    }
  }

  const renderStatusSelect = (invoice, status) => (
    <select
      aria-label={`Status for ${invoice.number}`}
      value={status}
      onChange={(event) => handleStatus(invoice, event.target.value)}
      className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-200 backdrop-blur-xl transition focus:border-white/50 focus:outline-none focus:ring-2 focus:ring-white/25"
    >
      {INVOICE_STATUSES.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  )

  const renderActions = (invoice) => (
    <RowActions
      invoice={invoice}
      confirming={confirmId === invoice.id}
      onView={() => setPreviewId(invoice.id)}
      onDownload={() => handleDownload(invoice)}
      onRequestDelete={() => setConfirmId(invoice.id)}
      onConfirmDelete={() => handleDelete(invoice)}
      onCancelDelete={() => setConfirmId(null)}
    />
  )

  return (
    <div className="flex flex-col gap-6">
      <ByomTipPill
        guideId="invoices"
        tip="Request a 50% deposit before locking travel. It protects you if the gig falls through."
        onOpenHelp={(id) => navigate(getGuideHref(id))}
      />
      <PageHeader
        eyebrow="Invoices"
        title="My Invoices"
        description="Every invoice you have created. Search, sort, update status, preview or download."
        actions={
          <Link to="/invoices/create" className={BUTTON_PRIMARY}>
            <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Create New Invoice
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {SUMMARY_KEYS.map((key) => (
          <div
            key={key}
            className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] tracking-wider text-zinc-400 uppercase">{key}</span>
              <span className="text-xs font-semibold text-white">{summary[key].count}</span>
            </div>
            <span className="font-display text-sm font-semibold text-white">{formatMoney(summary[key].zar, 'ZAR')}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <Segmented
          label="Filter by status"
          options={FILTER_OPTIONS.map((value) => ({ value, label: value }))}
          value={filter}
          onChange={setFilter}
        />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative block sm:w-72">
            <span className="sr-only">Search invoices</span>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" strokeWidth={1.75} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search subject, client or invoice #"
              className={`${FIELD_INPUT} pl-10`}
            />
          </label>
          <select
            aria-label="Sort invoices"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            className={`${FIELD_INPUT} sm:w-56`}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {rows.length === 0 ? (
        <GlassCard className="flex flex-col items-center gap-4 px-6 py-14 text-center">
          <Files className="h-6 w-6 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
          <p className="text-sm text-zinc-300">
            {invoices.length === 0 ? 'No invoices yet.' : 'No invoices match your search or filter.'}
          </p>
          <Link to="/invoices/create" className={BUTTON_PRIMARY}>
            <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Create your first invoice
          </Link>
        </GlassCard>
      ) : (
        <>
          <GlassCard className="hidden overflow-hidden p-0 md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] tracking-wider text-zinc-500 uppercase">
                    <th scope="col" className="px-4 py-3 font-medium">Date</th>
                    <th scope="col" className="px-4 py-3 font-medium">Subject</th>
                    <th scope="col" className="px-4 py-3 font-medium">Amount</th>
                    <th scope="col" className="px-4 py-3 font-medium">Status</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ invoice, status }) => (
                    <tr key={invoice.id} className="border-b border-white/5 last:border-0 hover:bg-white/[0.03]">
                      <td className="px-4 py-3 align-top">
                        <p className="text-white">{formatInvoiceDate(invoice.issueDate)}</p>
                        <p className="text-xs text-zinc-500">Due {formatInvoiceDate(invoice.dueDate)}</p>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <p className="font-semibold text-white">{getInvoiceSubject(invoice)}</p>
                        <p className="text-xs text-zinc-400">
                          {invoice.number} · {invoice.client.name || 'No client'}
                        </p>
                      </td>
                      <td className="px-4 py-3 align-top font-display whitespace-nowrap text-white">
                        {formatInvoiceMoney(invoice.total, invoice.currency)}
                      </td>
                      <td className="px-4 py-3 align-top">{renderStatusSelect(invoice, status)}</td>
                      <td className="px-4 py-3 align-top">{renderActions(invoice)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </GlassCard>

          <ul className="flex flex-col gap-4 md:hidden">
            {rows.map(({ invoice, status }) => (
              <li key={invoice.id}>
                <GlassCard className="flex flex-col gap-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">{getInvoiceSubject(invoice)}</p>
                      <p className="truncate text-xs text-zinc-400">
                        {invoice.number} · {invoice.client.name || 'No client'}
                      </p>
                    </div>
                    <span className="font-display shrink-0 text-sm font-semibold text-white">
                      {formatInvoiceMoney(invoice.total, invoice.currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-zinc-200">{formatInvoiceDate(invoice.issueDate)}</p>
                      <p className="text-[11px] text-zinc-500">Due {formatInvoiceDate(invoice.dueDate)}</p>
                    </div>
                    {renderStatusSelect(invoice, status)}
                  </div>
                  <div className="border-t border-white/10 pt-3">{renderActions(invoice)}</div>
                </GlassCard>
              </li>
            ))}
          </ul>
        </>
      )}

      {previewing && (
        <Modal title={`Invoice ${previewing.number}`} onClose={() => setPreviewId(null)}>
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div role="group" aria-label="Invoice status" className="flex flex-wrap gap-2">
                {INVOICE_STATUSES.map((option) => {
                  const active = getEffectiveStatus(previewing, todayIso) === option
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleStatus(previewing, option)}
                      className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${active ? PILL_ACTIVE : PILL_IDLE}`}
                    >
                      {PREVIEW_LABELS[option]}
                    </button>
                  )
                })}
              </div>
              <button type="button" onClick={() => handleDownload(previewing)} className={BUTTON_PRIMARY}>
                <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Download PDF
              </button>
            </div>
            <InvoicePreview record={previewing} details={liveDetails} template={templateFor(previewing)} />
          </div>
        </Modal>
      )}
    </div>
  )
}
