import { ZAR_PER_USD, toIsoDate, toZar } from './format'
import { getEffectiveStatus } from './invoices'
import { isCancelledGig } from './bookings'

export const REVENUE_MONTHS = 6

// Invoices tied to a cancelled gig are not expected revenue.
export function excludeCancelledGigInvoices(invoices, gigs) {
  const cancelledIds = new Set(gigs.filter(isCancelledGig).map((gig) => gig.id))
  return invoices.filter((invoice) => !invoice.gigId || !cancelledIds.has(invoice.gigId))
}

// Converts a ZAR amount into the selected display currency's units (no symbol).
export function fromZar(amountZar, currency = 'ZAR') {
  return currency === 'USD' ? amountZar / ZAR_PER_USD : amountZar
}

const monthKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

// Invoices are bucketed by issue date because paid invoices do not store a payment date.
export function buildRevenueSnapshot(invoices, now) {
  const todayIso = toIsoDate(now)
  const months = Array.from({ length: REVENUE_MONTHS }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (REVENUE_MONTHS - 1 - index), 1)
    return {
      key: monthKey(date),
      label: date.toLocaleString('en-US', { month: 'short' }),
      paid: 0,
      pending: 0,
    }
  })
  const monthIndex = new Map(months.map((month, index) => [month.key, index]))
  const totals = { Paid: 0, Pending: 0, Overdue: 0 }

  for (const invoice of invoices) {
    const status = getEffectiveStatus(invoice, todayIso)
    const amountZar = toZar(invoice.total, invoice.currency)
    totals[status] = (totals[status] ?? 0) + amountZar
    if (status === 'Overdue') continue

    const index = monthIndex.get(invoice.issueDate?.slice(0, 7))
    if (index === undefined) continue
    if (status === 'Paid') months[index].paid += amountZar
    else months[index].pending += amountZar
  }

  const current = months.at(-1).paid
  const previous = months.at(-2).paid
  const predicted = totals.Paid + totals.Pending

  return {
    paid: totals.Paid,
    pending: totals.Pending,
    overdue: totals.Overdue,
    predicted,
    collectedPct: predicted > 0 ? (totals.Paid / predicted) * 100 : 0,
    growth: previous > 0 ? Math.round(((current - previous) / previous) * 100) : null,
    months,
  }
}
