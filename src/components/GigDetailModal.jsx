import { useState } from 'react'
import { Ban, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import GigForm from './GigForm'
import GigInvoiceAction from './GigInvoiceAction'
import GigStatusDialog from './GigStatusDialog'
import Modal from './Modal'
import { useAuth } from '../context/AuthContext'
import { useBooking } from '../context/BookingContext'
import { useInvoices } from '../context/InvoiceContext'
import { useToast } from '../context/ToastContext'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../lib/classes'
import {
  GIG_STATUSES,
  canManageGig,
  formatGigDate,
  formatGigFee,
  formatGigTimeRange,
  isCancelledGig,
  toGigFormValues,
} from '../lib/bookings'
import { getEffectiveStatus } from '../lib/invoices'
import { formatMoney, startOfToday, toIsoDate } from '../lib/format'

// Payment status comes from the invoice linked to this gig; the gig itself stores no deposit field.
function describePayment(gig, invoices) {
  const invoice = invoices.find((item) => item.gigId === gig.id)
  if (!invoice) return 'No invoice yet'
  const status = getEffectiveStatus(invoice, toIsoDate(startOfToday()))
  if (status === 'Paid') return `Paid in full (${invoice.number})`
  return `${status}: ${formatMoney(invoice.total, invoice.currency)} outstanding (${invoice.number})`
}

function DetailRow({ label, children }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-[11px] font-semibold tracking-[0.14em] text-zinc-400 uppercase">{label}</dt>
      <dd className="text-sm text-white">{children}</dd>
    </div>
  )
}

export default function GigDetailModal({ gig, onClose }) {
  const { updateGig, setGigStatus, deleteGig } = useBooking()
  const { currentUser } = useAuth()
  const { invoices } = useInvoices()
  const { notify } = useToast()
  const [mode, setMode] = useState('view')
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [statusDialog, setStatusDialog] = useState(null)
  const [saving, setSaving] = useState(false)

  const cancelled = isCancelledGig(gig)
  const canManage = canManageGig(gig, currentUser)
  // The status dialog sits above this modal, so Escape should close only the dialog.
  const closeDetail = () => {
    if (!statusDialog) onClose()
  }

  const handleSave = async (values) => {
    setSaving(true)
    const result = await updateGig(gig.id, values)
    setSaving(false)
    if (!result.ok) {
      notify(`Gig not saved: ${result.error}`, 'error')
      return
    }
    setMode('view')
    notify('Gig updated')
  }

  const handleStatus = async (status) => {
    const result = await setGigStatus(gig.id, status)
    if (!result.ok) notify(`Status not saved: ${result.error}`, 'error')
  }

  const handleDelete = async () => {
    const result = await deleteGig(gig.id)
    if (!result.ok) {
      notify(`Gig not deleted: ${result.error}`, 'error')
      return
    }
    notify('Gig deleted', 'info')
    onClose()
  }

  return (
    <>
      <Modal title={mode === 'edit' ? 'Edit gig' : gig.eventName} onClose={closeDetail}>
        {mode === 'edit' ? (
          <GigForm
            initialValues={toGigFormValues(gig)}
            submitLabel="Save Changes"
            saving={saving}
            onSubmit={handleSave}
            onCancel={() => setMode('view')}
          />
        ) : (
          <div className="flex flex-col gap-6">
            {cancelled && (
              <div className="rounded-2xl border border-rose-300/30 bg-rose-300/10 p-4">
                <p className="text-sm font-semibold text-rose-100">
                  Cancelled{gig.cancelledAt ? ` on ${formatGigDate(toIsoDate(new Date(gig.cancelledAt)))}` : ''}
                </p>
                {gig.cancellationReason && (
                  <p className="mt-1 text-sm text-rose-100/80">Reason: {gig.cancellationReason}</p>
                )}
              </div>
            )}

            {gig.flyerUrl && (
              <img
                src={gig.flyerUrl}
                alt={`${gig.eventName} flyer`}
                className="mx-auto max-h-72 w-auto max-w-full rounded-2xl border border-white/15 bg-black/30 object-contain"
              />
            )}

            <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <DetailRow label="Date">{formatGigDate(gig.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</DetailRow>
              <DetailRow label="Time">{formatGigTimeRange(gig) || 'To be confirmed'}</DetailRow>
              <DetailRow label="Venue">{gig.venue}</DetailRow>
              <DetailRow label="City">{gig.city}</DetailRow>
              <DetailRow label="Promoter">{gig.promoterName || 'Not added'}</DetailRow>
              <DetailRow label="Promoter phone">{gig.promoterPhone || 'Not added'}</DetailRow>
              <DetailRow label="Promoter email">{gig.promoterEmail || 'Not added'}</DetailRow>
              <DetailRow label="Fee">{formatGigFee(gig)}</DetailRow>
              <DetailRow label="Notes">{gig.notes || 'No notes'}</DetailRow>
              <DetailRow label="Payment status">{describePayment(gig, invoices)}</DetailRow>
            </dl>

            {!cancelled && (
              <div className="flex flex-col gap-2">
                <p className="text-[11px] font-semibold tracking-[0.14em] text-zinc-400 uppercase">Status</p>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Gig status">
                  {GIG_STATUSES.map((status) => (
                    <button
                      key={status}
                      type="button"
                      aria-pressed={gig.status === status}
                      onClick={() => handleStatus(status)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                        gig.status === status
                          ? 'border-white bg-white text-zinc-950'
                          : 'border-white/20 bg-white/10 text-zinc-200 hover:bg-white/20'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!cancelled && (
              <div className="flex flex-col gap-2">
                <p className="text-[11px] font-semibold tracking-[0.14em] text-zinc-400 uppercase">Invoice</p>
                <div>
                  <GigInvoiceAction gig={gig} />
                </div>
              </div>
            )}

            <div className="flex flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
              {confirmingDelete ? (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-sm text-rose-200">Delete this gig for good?</p>
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="rounded-xl border border-rose-300/40 bg-rose-500/20 px-4 py-2 text-sm font-medium text-rose-100 transition hover:bg-rose-500/30"
                  >
                    Yes, delete
                  </button>
                  <button type="button" onClick={() => setConfirmingDelete(false)} className={BUTTON_GHOST}>
                    Keep it
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-rose-200 transition hover:bg-rose-500/10"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  Delete gig
                </button>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {canManage && cancelled && (
                  <button type="button" onClick={() => setStatusDialog('restore')} className={BUTTON_PRIMARY}>
                    <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    Restore Gig
                  </button>
                )}
                {canManage && !cancelled && (
                  <button
                    type="button"
                    onClick={() => setStatusDialog('cancel')}
                    className="inline-flex items-center gap-2 rounded-xl border border-rose-300/40 bg-rose-500/10 px-4 py-2 text-sm font-medium text-rose-100 transition hover:bg-rose-500/20"
                  >
                    <Ban className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    Cancel Gig
                  </button>
                )}
                {!cancelled && (
                  <button type="button" onClick={() => setMode('edit')} className={BUTTON_GHOST}>
                    <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    Edit details
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
      {statusDialog && <GigStatusDialog mode={statusDialog} gig={gig} onClose={() => setStatusDialog(null)} />}
    </>
  )
}
