import { useState } from 'react'
import Modal from './Modal'
import { useBooking } from '../context/BookingContext'
import { useToast } from '../context/ToastContext'
import { notifyGigStatusChange } from '../lib/gigNotifications'
import { CANCELLATION_REASON_MAX_LENGTH } from '../lib/bookings'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../lib/classes'

const COPY = {
  cancel: { title: 'Cancel gig', action: 'cancelled', confirm: 'Cancel gig', busy: 'Cancelling...' },
  restore: { title: 'Restore gig', action: 'restored', confirm: 'Restore gig', busy: 'Restoring...' },
}

// Confirms a cancel (with an optional reason) or a restore, saves the change, then notifies guests and the promoter.
export default function GigStatusDialog({ mode, gig, onClose }) {
  const { cancelGig, restoreGig } = useBooking()
  const { notify } = useToast()
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const copy = COPY[mode]
  const isCancel = mode === 'cancel'

  const handleConfirm = async () => {
    setBusy(true)
    const result = isCancel ? await cancelGig(gig.id, reason) : await restoreGig(gig.id)
    if (!result.ok) {
      setBusy(false)
      notify(result.error || 'Gig could not be updated.', 'error')
      return
    }

    const verb = isCancel ? 'cancelled' : 'restored'
    const notice = await notifyGigStatusChange({ gigId: gig.id, action: copy.action, reason: reason.trim() })
    if (!notice.ok) notify(`Gig ${verb}, but notifications failed: ${notice.error}`, 'error')
    else if (!notice.emailConfigured) notify(`Gig ${verb}. Email is not configured, so guests were not emailed.`, 'info')
    else notify(`Gig ${verb}. ${notice.sent} of ${notice.recipients} notified.`)
    onClose()
  }

  return (
    <Modal
      title={copy.title}
      onClose={busy ? () => {} : onClose}
      widthClass="max-w-md"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={BUTTON_GHOST}>
            Back
          </button>
          <button type="button" onClick={handleConfirm} disabled={busy} className={BUTTON_PRIMARY}>
            {busy ? copy.busy : copy.confirm}
          </button>
        </>
      }
    >
      {isCancel ? (
        <div className="space-y-4">
          <p className="text-sm text-zinc-300">
            The gig will be greyed out and moved to the bottom of your list. Guests on the guestlist and the promoter will
            be emailed.
          </p>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-zinc-400">Reason (optional)</span>
            <textarea
              rows={3}
              value={reason}
              maxLength={CANCELLATION_REASON_MAX_LENGTH}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. Venue closed for renovations"
              className={`${FIELD_INPUT} resize-none`}
            />
          </label>
        </div>
      ) : (
        <p className="text-sm text-zinc-300">
          The gig will return to Pending status, and guests and the promoter will be emailed that it is back on.
        </p>
      )}
    </Modal>
  )
}
