import { parseIsoDate, toZar } from './format'

export const INVOICE_STATUSES = ['Pending', 'Paid', 'Overdue']
export const INVOICE_FILTERS = ['All', ...INVOICE_STATUSES]
export const INVOICE_CURRENCIES = ['ZAR', 'USD']
export const DUE_WINDOWS = [7, 14, 30]
export const ACCENT_LABELS = { dark: 'Dark Minimal', light: 'Clean Light Print', mono: 'Monochrome' }
export const ALIGN_LABELS = { left: 'Left', center: 'Center', right: 'Right' }
export const ACCOUNT_TYPES = ['Cheque', 'Savings', 'Current', 'Transmission']
export const REFERENCE_FORMATS = ['Invoice Number', 'Client Name + Invoice Number', 'Artist Name + Invoice Number']
export const BANKING_FIELDS = ['bankName', 'accountHolder', 'accountNumber', 'accountType', 'branchCode']
export const DETAIL_FORM_FIELDS = [
  'businessName',
  'address',
  'city',
  'cell',
  'email',
  'website',
  'vatNumber',
  ...BANKING_FIELDS,
  'referenceFormat',
  'dueDays',
  'paymentNotes',
  'footerTerms',
]

export const EMPTY_DETAILS = {
  logoDataUrl: '',
  businessName: '',
  address: '',
  city: '',
  cell: '',
  email: '',
  website: '',
  vatNumber: '',
  bankName: '',
  accountHolder: '',
  accountNumber: '',
  accountType: 'Cheque',
  branchCode: '',
  referenceFormat: 'Invoice Number',
  dueDays: 14,
  paymentNotes: '',
  footerTerms: '',
}

export const EMPTY_TEMPLATE = {
  name: '',
  accent: 'dark',
  headerAlign: 'left',
  showLogo: true,
  showBanking: true,
  showTax: false,
  showNotes: true,
  footerMessage: '',
}

export const BUILT_IN_TEMPLATES = [
  {
    ...EMPTY_TEMPLATE,
    id: 'tpl-minimal-dark',
    name: 'Minimal Dark Studio',
    accent: 'dark',
    headerAlign: 'left',
    showTax: false,
    footerMessage: 'Thank you for booking with B.Y.O.M.',
    builtIn: true,
  },
  {
    ...EMPTY_TEMPLATE,
    id: 'tpl-clean-white',
    name: 'Clean Agency White',
    accent: 'light',
    headerAlign: 'right',
    showTax: true,
    footerMessage: 'Payment is due by the date shown above.',
    builtIn: true,
  },
  {
    ...EMPTY_TEMPLATE,
    id: 'tpl-mono-grid',
    name: 'Monochrome Grid',
    accent: 'mono',
    headerAlign: 'center',
    showNotes: false,
    builtIn: true,
  },
]

export function createId(prefix) {
  const random = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
  return `${prefix}-${random}`
}

export function pickFields(source, keys) {
  return Object.fromEntries(keys.map((key) => [key, source[key] ?? EMPTY_DETAILS[key] ?? '']))
}

export function formatInvoiceNumber(sequence) {
  return `BYOM-${String(sequence).padStart(3, '0')}`
}

export function formatInvoiceMoney(amount, currency = 'ZAR') {
  const symbol = currency === 'USD' ? '$' : 'R '
  const value = Number(amount) || 0
  return `${symbol}${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function formatInvoiceDate(isoDate) {
  return parseIsoDate(isoDate).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function toNumber(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

const roundCents = (value) => Math.round(value * 100) / 100

export function lineTotal(item) {
  return roundCents(toNumber(item.qty) * toNumber(item.unitPrice))
}

export function computeTotals(lineItems, taxPercent, discount) {
  const subtotal = roundCents(lineItems.reduce((sum, item) => sum + lineTotal(item), 0))
  const appliedDiscount = Math.min(Math.max(discount, 0), subtotal)
  const taxable = subtotal - appliedDiscount
  const taxAmount = roundCents((taxable * taxPercent) / 100)
  return {
    subtotal,
    discount: roundCents(appliedDiscount),
    taxAmount,
    total: roundCents(taxable + taxAmount),
  }
}

// Turns the editable builder form into a stored invoice record with numeric values and totals.
export function buildInvoiceRecord(form, { id = null, number, createdAt = null }) {
  const lineItems = form.lineItems
    .filter((item) => item.description.trim())
    .map((item) => ({
      id: item.id,
      description: item.description.trim(),
      qty: toNumber(item.qty),
      unitPrice: toNumber(item.unitPrice),
    }))
  const taxPercent = toNumber(form.taxPercent)
  const totals = computeTotals(lineItems, taxPercent, toNumber(form.discount))

  return {
    id,
    number,
    createdAt,
    templateId: form.templateId,
    gigId: form.gigId || null,
    subject: (form.subject ?? '').trim(),
    status: form.status,
    currency: form.currency,
    issueDate: form.issueDate,
    dueDate: form.dueDate,
    client: {
      name: form.client.name.trim(),
      company: form.client.company.trim(),
      email: form.client.email.trim(),
      address: form.client.address.trim(),
    },
    lineItems,
    taxPercent,
    ...totals,
    showBanking: form.includeBanking,
    banking: pickFields(form.banking, BANKING_FIELDS),
    notes: form.notes.trim(),
  }
}

export function validateInvoice(form) {
  const errors = {}
  if (!form.client.name.trim()) errors.clientName = 'Enter a client name.'
  if (!form.issueDate) errors.issueDate = 'Choose an issue date.'
  if (!form.dueDate) errors.dueDate = 'Choose a due date.'
  else if (form.issueDate && form.dueDate < form.issueDate) errors.dueDate = 'Due date must be after the issue date.'

  const filled = form.lineItems.filter((item) => item.description.trim())
  if (filled.length === 0) errors.lineItems = 'Add at least one line item with a description.'
  else if (filled.some((item) => toNumber(item.qty) <= 0 || toNumber(item.unitPrice) < 0)) {
    errors.lineItems = 'Quantities must be above zero and prices cannot be negative.'
  }
  return errors
}

// Pending invoices past their due date are shown as Overdue without changing the stored status.
export function getEffectiveStatus(invoice, todayIso) {
  if (invoice.status === 'Pending' && invoice.dueDate < todayIso) return 'Overdue'
  return invoice.status
}

// Older invoices have no subject, so fall back to the first line item, then the client name.
export function getInvoiceSubject(invoice) {
  return invoice.subject?.trim() || invoice.lineItems?.[0]?.description || invoice.client?.name || 'Untitled invoice'
}

export function daysPastDue(invoice, today) {
  return Math.max(0, Math.round((today - parseIsoDate(invoice.dueDate)) / 86400000))
}

export function resolveReference(format, number, { clientName, artistName }) {
  if (format === 'Client Name + Invoice Number') return `${clientName || 'Client'} ${number}`
  if (format === 'Artist Name + Invoice Number') return `${artistName || 'Artist'} ${number}`
  return number
}

// Shapes invoice state into the same alert objects the Quick Actions page renders.
export function buildInvoiceAlerts(invoices, today, todayIso) {
  return invoices.flatMap((invoice) => {
    const status = getEffectiveStatus(invoice, todayIso)
    const amount = toZar(invoice.total, invoice.currency)
    const base = {
      id: `invoice-${invoice.id}`,
      kind: 'invoice',
      roles: ['dj', 'influencer'],
      amount,
      actionLabel: 'View invoice',
      actionTo: '/invoices/create',
    }
    if (status === 'Overdue') {
      return [
        {
          ...base,
          severity: 'high',
          title: `Invoice ${invoice.number} is overdue`,
          detail: `${invoice.client.name || 'Client'} · ${daysPastDue(invoice, today)} days past due`,
        },
      ]
    }
    if (status === 'Pending') {
      return [
        {
          ...base,
          severity: 'low',
          title: `Invoice ${invoice.number} awaiting payment`,
          detail: `${invoice.client.name || 'Client'} · due ${formatInvoiceDate(invoice.dueDate)}`,
        },
      ]
    }
    return []
  })
}

export const MAX_LOGO_BYTES = 2 * 1024 * 1024
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/svg+xml']
const MAX_LOGO_PX = 800

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not read that image.'))
    image.src = source
  })
}

// Rasterises the upload to a bounded PNG so jsPDF can embed it, including SVG logos.
export async function readLogoFile(file) {
  if (!LOGO_TYPES.includes(file.type)) throw new Error('Upload a PNG, JPG or SVG logo.')
  if (file.size > MAX_LOGO_BYTES) throw new Error('Logo must be 2 MB or smaller.')

  const image = await loadImage(await readAsDataUrl(file))
  const width = image.naturalWidth || MAX_LOGO_PX
  const height = image.naturalHeight || MAX_LOGO_PX
  const scale = Math.min(1, MAX_LOGO_PX / Math.max(width, height))

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const context = canvas.getContext('2d')
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/png')
}
