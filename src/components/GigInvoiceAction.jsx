import { useNavigate } from 'react-router-dom'
import { FilePlus, FileText } from 'lucide-react'
import { useInvoices } from '../context/InvoiceContext'
import { useToast } from '../context/ToastContext'
import { BUTTON_GHOST } from '../lib/classes'

// Shows either a Generate Invoice button or a link to the linked invoice. Clicks stop propagation so it works inside clickable cards.
export default function GigInvoiceAction({ gig, className = '' }) {
  const { invoices, createInvoiceFromGig } = useInvoices()
  const { notify } = useToast()
  const navigate = useNavigate()
  const existing = invoices.find((invoice) => invoice.gigId === gig.id)

  if (existing) {
    return (
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation()
          navigate(`/invoices/create?edit=${existing.id}`)
        }}
        className={`${BUTTON_GHOST} ${className}`}
      >
        <FileText className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        View / Edit Invoice (#{existing.number})
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={async (event) => {
        event.stopPropagation()
        const result = await createInvoiceFromGig(gig)
        if (!result.ok) {
          notify(`Invoice not created: ${result.error}`, 'error')
          return
        }
        notify(`${result.record.number} generated for ${gig.eventName}.`)
      }}
      className={`${BUTTON_GHOST} ${className}`}
    >
      <FilePlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      Generate Invoice
    </button>
  )
}
