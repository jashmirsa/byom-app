import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import GigForm from '../../components/GigForm'
import PageHeader from '../../components/PageHeader'
import { useBooking } from '../../context/BookingContext'
import { useInvoices } from '../../context/InvoiceContext'
import { useToast } from '../../context/ToastContext'
import { EMPTY_GIG } from '../../lib/bookings'

export default function AddGig() {
  const { addGig } = useBooking()
  const { createInvoiceFromGig } = useInvoices()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [formKey] = useState(0)
  const [saving, setSaving] = useState(false)

  // Redirects to My Gigs only after the database confirms the gig row.
  const save = async (values, withInvoice) => {
    setSaving(true)
    const result = await addGig(values)
    if (!result.ok) {
      setSaving(false)
      notify(`Gig not saved: ${result.error}`, 'error')
      return
    }

    if (withInvoice) {
      const invoice = await createInvoiceFromGig(result.gig)
      if (!invoice.ok) {
        notify(`${result.gig.eventName} saved, but the invoice failed: ${invoice.error}`, 'error')
      } else {
        notify(`${result.gig.eventName} saved and ${invoice.record.number} generated.`)
      }
    } else {
      notify(`${result.gig.eventName} saved. Venue & Promoter Database updated.`)
    }
    navigate('/booking/my-gigs')
  }

  return (
    <>
      <PageHeader
        eyebrow="Booking Planner"
        title="Add New Gig"
        description="Saved gigs appear straight away in My Gigs and the Home upcoming feed."
      />
      <div className="glass rounded-2xl p-6 md:p-8">
        <GigForm
          key={formKey}
          initialValues={EMPTY_GIG}
          submitLabel="Save Changes"
          saving={saving}
          onSubmit={(values) => save(values, false)}
          secondaryLabel="Save Gig & Generate Invoice"
          onSecondarySubmit={(values) => save(values, true)}
        />
      </div>
    </>
  )
}

