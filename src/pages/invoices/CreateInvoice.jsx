import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Download, GripVertical, Plus, Save, Trash2 } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import GlassCard from '../../components/GlassCard'
import TextField from '../../components/TextField'
import Segmented from '../../components/Segmented'
import RecentInvoices from '../../components/RecentInvoices'
import { InvoicePreview } from '../../components/InvoicePreview'
import { useBooking } from '../../context/BookingContext'
import { useInvoices } from '../../context/InvoiceContext'
import { useAccount } from '../../context/AccountContext'
import { useToast } from '../../context/ToastContext'
import { useAdmin } from '../../context/AdminContext'
import { downloadInvoicePdf } from '../../lib/invoicePdf'
import { resolveInvoiceDetails } from '../../lib/brandLogo'
import {
  BANKING_FIELDS,
  INVOICE_CURRENCIES,
  INVOICE_FILTERS,
  buildInvoiceRecord,
  createId,
  formatInvoiceNumber,
  pickFields,
  validateInvoice,
} from '../../lib/invoices'
import { addDays, startOfToday, toIsoDate } from '../../lib/format'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'

const DUE_OPTIONS = [7, 14, 30]

function newLine(overrides = {}) {
  return { id: createId('line'), description: '', qty: 1, unitPrice: '', ...overrides }
}

function buildInitialForm({ templates, defaultTemplateId, details, presetTemplateId }) {
  const today = startOfToday()
  const templateId = templates.some((template) => template.id === presetTemplateId)
    ? presetTemplateId
    : defaultTemplateId ?? templates[0]?.id
  return {
    templateId,
    gigId: '',
    subject: '',
    status: 'Pending',
    currency: 'ZAR',
    issueDate: toIsoDate(today),
    dueDate: toIsoDate(addDays(today, Number(details.dueDays) || 14)),
    client: { name: '', company: '', email: '', address: '' },
    lineItems: [newLine()],
    taxPercent: 0,
    discount: 0,
    includeBanking: true,
    notes: '',
  }
}

// Converts a saved invoice record back into editable form values.
function formFromRecord(record) {
  const lineItems = record.lineItems?.length
    ? record.lineItems.map((item) => ({
        id: item.id ?? createId('line'),
        description: item.description ?? '',
        qty: item.qty ?? 1,
        unitPrice: item.unitPrice ?? '',
      }))
    : [newLine()]
  return {
    templateId: record.templateId,
    gigId: record.gigId ?? '',
    subject: record.subject ?? '',
    status: record.status ?? 'Pending',
    currency: record.currency ?? 'ZAR',
    issueDate: record.issueDate ?? '',
    dueDate: record.dueDate ?? '',
    client: {
      name: record.client?.name ?? '',
      company: record.client?.company ?? '',
      email: record.client?.email ?? '',
      address: record.client?.address ?? '',
    },
    lineItems,
    taxPercent: record.taxPercent ?? 0,
    discount: record.discount ?? 0,
    includeBanking: record.showBanking ?? true,
    notes: record.notes ?? '',
  }
}

export default function CreateInvoice() {
  const { gigs } = useBooking()
  const { details, templates, defaultTemplateId, nextNumber, invoices, addInvoice, updateInvoice } = useInvoices()
  const { brandKit } = useAccount()
  const { notify } = useToast()
  const { settings } = useAdmin()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const editId = searchParams.get('edit')
  const editingRecord = editId ? (invoices.find((item) => item.id === editId) ?? null) : null
  const [form, setForm] = useState(() =>
    editingRecord
      ? formFromRecord(editingRecord)
      : buildInitialForm({ templates, defaultTemplateId, details, presetTemplateId: searchParams.get('template') }),
  )
  const [errors, setErrors] = useState({})
  const [filter, setFilter] = useState('All')
  const dragIndex = useRef(null)
  const hydratedIdRef = useRef(editingRecord?.id ?? null)

  // Loads the invoice into the form once it is available (for example after a page refresh).
  useEffect(() => {
    if (!editingRecord) {
      if (hydratedIdRef.current !== null) {
        hydratedIdRef.current = null
        setForm(buildInitialForm({ templates, defaultTemplateId, details, presetTemplateId: null }))
        setErrors({})
      }
      return
    }
    if (hydratedIdRef.current === editingRecord.id) return
    hydratedIdRef.current = editingRecord.id
    setForm(formFromRecord(editingRecord))
    setErrors({})
  }, [editingRecord, templates, defaultTemplateId, details])

  const template = templates.find((item) => item.id === form.templateId) ?? templates[0]
  const bankingSnapshot = useMemo(() => pickFields(details, BANKING_FIELDS), [details])
  const liveDetails = useMemo(() => resolveInvoiceDetails(details, brandKit.logo), [details, brandKit.logo])

  // Live preview uses the same builder as saving, with the banking snapshot from details.
  const previewRecord = useMemo(
    () =>
      buildInvoiceRecord(
        { ...form, banking: bankingSnapshot },
        editingRecord
          ? { id: editingRecord.id, number: editingRecord.number, createdAt: editingRecord.createdAt }
          : { id: null, number: formatInvoiceNumber(nextNumber), createdAt: null },
      ),
    [form, bankingSnapshot, nextNumber, editingRecord],
  )

  const patch = (fields) => setForm((current) => ({ ...current, ...fields }))
  const patchClient = (field, value) => setForm((current) => ({ ...current, client: { ...current.client, [field]: value } }))
  const clearError = (key) => setErrors((current) => ({ ...current, [key]: undefined }))

  const updateLine = (id, field, value) => {
    setForm((current) => ({
      ...current,
      lineItems: current.lineItems.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    }))
    clearError('lineItems')
  }

  const removeLine = (id) => {
    setForm((current) => ({
      ...current,
      lineItems: current.lineItems.length > 1 ? current.lineItems.filter((item) => item.id !== id) : current.lineItems,
    }))
  }

  const moveLine = (from, to) => {
    if (from === null || from === to) return
    setForm((current) => {
      const next = [...current.lineItems]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved)
      return { ...current, lineItems: next }
    })
  }

  // Autofill from a gig: promoter becomes the client, venue becomes the company, fee becomes the line price.
  const applyGig = (gigId) => {
    const gig = gigs.find((item) => item.id === gigId)
    if (!gig) {
      patch({ gigId: '' })
      return
    }
    setForm((current) => ({
      ...current,
      gigId: gig.id,
      subject: gig.eventName || gig.venue || current.subject,
      currency: gig.currency,
      client: {
        ...current.client,
        name: gig.promoterName || current.client.name,
        company: gig.venue,
        email: gig.promoterEmail || current.client.email,
        address: gig.city,
      },
      lineItems: [newLine({ description: `${gig.eventName} performance`, unitPrice: gig.fee || '' })],
    }))
    notify(`Autofilled from ${gig.eventName}.`)
  }

  const setDueWindow = (days) => {
    patch({ dueDate: toIsoDate(addDays(new Date(`${form.issueDate}T00:00:00`), days)) })
    clearError('dueDate')
  }

  const handleSave = async ({ download }) => {
    const found = validateInvoice(form)
    if (Object.keys(found).length > 0) {
      setErrors(found)
      notify('Check the highlighted fields.', 'error')
      return
    }
    let result
    if (editingRecord) {
      result = await updateInvoice(editingRecord.id, { ...form, banking: bankingSnapshot })
    } else {
      result = await addInvoice({ ...form, banking: bankingSnapshot, includeBanking: form.includeBanking })
    }
    if (!result.ok) {
      notify(`Invoice not saved: ${result.error}`, 'error')
      return
    }
    const record = result.record
    notify(editingRecord ? `${record.number} updated.` : `${record.number} saved.`)
    if (download) {
      if (!settings.toggles.pdfExports) {
        notify('PDF exports are paused by Pianoland.', 'info')
      } else {
        try {
          await downloadInvoicePdf({ record, details: liveDetails, template })
        } catch {
          notify('Could not generate the PDF. Please try again.', 'error')
        }
      }
    }
    if (editingRecord) {
      navigate('/invoices/all')
      return
    }
    setForm(buildInitialForm({ templates, defaultTemplateId, details, presetTemplateId: form.templateId }))
    setErrors({})
  }

  const handleDownloadSaved = async (invoice) => {
    if (!settings.toggles.pdfExports) {
      notify('PDF exports are paused by Pianoland.', 'info')
      return
    }
    const saved = templates.find((item) => item.id === invoice.templateId) ?? template
    try {
      await downloadInvoicePdf({ record: invoice, details: liveDetails, template: saved })
    } catch {
      notify('Could not generate the PDF. Please try again.', 'error')
    }
  }

  return (
    <>
      <Link to="/invoices/all" className={`${BUTTON_GHOST} mb-6`}>
        <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        Back to My Invoices
      </Link>
      <PageHeader
        eyebrow="Invoices"
        title={editingRecord ? `Edit ${editingRecord.number}` : 'Create New Invoice'}
        description={
          editingRecord
            ? 'Update the line items, dates or status. Saving replaces this invoice in My Invoices.'
            : 'Autofill from a gig, adjust the line items, and watch the preview update as you type.'
        }
        actions={
          <>
            <button type="button" onClick={() => handleSave({ download: false })} className={BUTTON_GHOST}>
              <Save className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              {editingRecord ? 'Save changes' : 'Save invoice'}
            </button>
            <button type="button" onClick={() => handleSave({ download: true })} className={BUTTON_PRIMARY}>
              <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Save and download PDF
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <GlassCard className="flex flex-col gap-4 p-5">
            <h2 className="text-sm font-semibold text-white">Source and template</h2>
            <TextField
              label="Autofill from gig"
              value={form.gigId}
              onChange={(event) => applyGig(event.target.value)}
              options={[{ value: '', label: 'No gig selected' }, ...gigs.map((gig) => ({ value: gig.id, label: `${gig.eventName} · ${gig.date}` }))]}
              wide
            />
            <TextField
              label="Subject / Project name"
              value={form.subject}
              onChange={(event) => patch({ subject: event.target.value })}
              placeholder="e.g. ICC Durban DJ Set / Summer Campaign"
              wide
            />
            <TextField
              label="Template"
              value={form.templateId}
              onChange={(event) => patch({ templateId: event.target.value })}
              options={templates.map((item) => ({ value: item.id, label: item.name }))}
              wide
            />
          </GlassCard>

          <GlassCard className="flex flex-col gap-4 p-5">
            <h2 className="text-sm font-semibold text-white">Client</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                label="Client name"
                value={form.client.name}
                onChange={(event) => {
                  patchClient('name', event.target.value)
                  clearError('clientName')
                }}
                error={errors.clientName}
              />
              <TextField label="Company" value={form.client.company} onChange={(event) => patchClient('company', event.target.value)} />
              <TextField label="Email" type="email" value={form.client.email} onChange={(event) => patchClient('email', event.target.value)} />
              <TextField label="Address" value={form.client.address} onChange={(event) => patchClient('address', event.target.value)} />
            </div>
          </GlassCard>

          <GlassCard className="flex flex-col gap-4 p-5">
            <h2 className="text-sm font-semibold text-white">Dates and payment</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                label="Issue date"
                type="date"
                value={form.issueDate}
                onChange={(event) => {
                  patch({ issueDate: event.target.value })
                  clearError('issueDate')
                }}
                error={errors.issueDate}
              />
              <TextField
                label="Due date"
                type="date"
                value={form.dueDate}
                onChange={(event) => {
                  patch({ dueDate: event.target.value })
                  clearError('dueDate')
                }}
                error={errors.dueDate}
              />
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-zinc-400">Due in</span>
              <div className="flex flex-wrap gap-2">
                {DUE_OPTIONS.map((days) => (
                  <button key={days} type="button" onClick={() => setDueWindow(days)} className={BUTTON_GHOST}>
                    {days} days
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-zinc-400">Currency</span>
                <Segmented
                  label="Currency"
                  options={INVOICE_CURRENCIES.map((value) => ({ value, label: value }))}
                  value={form.currency}
                  onChange={(currency) => patch({ currency })}
                />
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-zinc-400">Status</span>
                <Segmented
                  label="Status"
                  options={[
                    { value: 'Pending', label: 'Pending' },
                    { value: 'Paid', label: 'Paid' },
                  ]}
                  value={form.status}
                  onChange={(status) => patch({ status })}
                />
              </div>
            </div>
            <label className="flex items-center gap-3 text-sm text-zinc-200">
              <input
                type="checkbox"
                checked={form.includeBanking}
                onChange={(event) => patch({ includeBanking: event.target.checked })}
                className="h-4 w-4 accent-white"
              />
              Include banking details
            </label>
          </GlassCard>

          <GlassCard className="flex flex-col gap-4 p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-white">Line items</h2>
              <button type="button" onClick={() => patch({ lineItems: [...form.lineItems, newLine()] })} className={BUTTON_GHOST}>
                <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Add line
              </button>
            </div>
            {errors.lineItems && <p className="text-xs text-zinc-300">{errors.lineItems}</p>}
            <div className="flex flex-col gap-3">
              {form.lineItems.map((item, index) => (
                <div
                  key={item.id}
                  draggable
                  onDragStart={() => {
                    dragIndex.current = index
                  }}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault()
                    moveLine(dragIndex.current, index)
                    dragIndex.current = null
                  }}
                  className="grid grid-cols-1 items-end gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-3 sm:grid-cols-[auto_minmax(0,1fr)_72px_104px_auto]"
                >
                  <GripVertical className="mb-2.5 h-4 w-4 cursor-grab text-zinc-500" strokeWidth={1.75} aria-label="Drag to reorder" />
                  <TextField
                    label={`Description ${index + 1}`}
                    value={item.description}
                    onChange={(event) => updateLine(item.id, 'description', event.target.value)}
                  />
                  <TextField label="Qty" type="number" value={item.qty} onChange={(event) => updateLine(item.id, 'qty', event.target.value)} />
                  <TextField
                    label="Unit price"
                    type="number"
                    value={item.unitPrice}
                    onChange={(event) => updateLine(item.id, 'unitPrice', event.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => removeLine(item.id)}
                    aria-label={`Remove line ${index + 1}`}
                    className="mb-0.5 rounded-full border border-white/10 p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                label="Discount (amount)"
                type="number"
                value={form.discount}
                onChange={(event) => patch({ discount: event.target.value })}
              />
              <TextField label="Tax (%)" type="number" value={form.taxPercent} onChange={(event) => patch({ taxPercent: event.target.value })} />
            </div>
            <TextField label="Notes" value={form.notes} onChange={(event) => patch({ notes: event.target.value })} rows={3} wide />
          </GlassCard>
        </div>

        <div className="flex flex-col gap-6 xl:sticky xl:top-6 xl:self-start">
          <InvoicePreview record={previewRecord} details={liveDetails} template={template} />
        </div>
      </div>

      <section className="mt-10 flex flex-col gap-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h2 className="font-display text-lg font-bold text-white uppercase">Recent invoices</h2>
          <Segmented label="Filter invoices" options={INVOICE_FILTERS.map((value) => ({ value, label: value }))} value={filter} onChange={setFilter} />
        </div>
        <RecentInvoices filter={filter} onDownload={handleDownloadSaved} />
      </section>
    </>
  )
}
