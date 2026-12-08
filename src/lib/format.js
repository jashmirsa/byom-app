export const ZAR_PER_USD = 18.5

const zarFormatter = new Intl.NumberFormat('en-ZA', {
  style: 'currency',
  currency: 'ZAR',
  maximumFractionDigits: 0,
})
const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

// Formats a value already expressed in the target currency.
export function formatCurrencyValue(amount, currency = 'ZAR') {
  return currency === 'USD' ? usdFormatter.format(amount) : zarFormatter.format(amount)
}

export function formatMoney(amountZar, currency = 'ZAR') {
  return formatCurrencyValue(currency === 'USD' ? amountZar / ZAR_PER_USD : amountZar, currency)
}

export function startOfToday() {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  return date
}

export function addDays(date, days) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function isSameDay(a, b) {
  return a.toDateString() === b.toDateString()
}

// Dates are stored as local calendar strings so they survive JSON and stay timezone-safe.
export function toIsoDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseIsoDate(value) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function toZar(amount, currency = 'ZAR') {
  return currency === 'USD' ? amount * ZAR_PER_USD : amount
}

export function getGreeting(date = new Date()) {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}
