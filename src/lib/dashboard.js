import { getEffectiveStatus } from './invoices'
import { parseIsoDate, toZar } from './format'
import { CANCELLED_STATUS } from './bookings'

const DAY_MS = 86400000
const normalizeName = (name) => name.trim().toLowerCase()

export function countGigsThisMonth(gigs, now) {
  return gigs.filter((gig) => {
    if (gig.status === CANCELLED_STATUS) return false
    const date = parseIsoDate(gig.date)
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth()
  }).length
}

export function formatNextGigIn(gigs, today) {
  const upcoming = gigs
    .filter((gig) => gig.status !== CANCELLED_STATUS)
    .map((gig) => parseIsoDate(gig.date))
    .filter((date) => date >= today)
    .sort((a, b) => a - b)
  if (upcoming.length === 0) return 'None'
  const days = Math.round((upcoming[0] - today) / DAY_MS)
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return `${days} days`
}

// Sums unpaid invoices in ZAR; the caller converts to the active currency.
export function sumUnpaidZar(invoices, todayIso) {
  return invoices.reduce((total, invoice) => {
    const status = getEffectiveStatus(invoice, todayIso)
    if (status !== 'Pending' && status !== 'Overdue') return total
    return total + toZar(invoice.total, invoice.currency)
  }, 0)
}

export function countVenuesOnFile(contacts, scoutedVenues) {
  const names = [
    ...contacts.filter((contact) => contact.type === 'Club' || contact.type === 'Festival').map((contact) => contact.name),
    ...scoutedVenues.map((venue) => venue.name),
  ]
  return new Set(names.filter(Boolean).map(normalizeName)).size
}

export function countActiveCampaigns(brandCrm) {
  return brandCrm.filter((brand) => brand.status === 'Negotiating' || brand.status === 'Confirmed').length
}

export function countBrandPartners(brandCrm) {
  return brandCrm.filter((brand) => brand.status === 'Confirmed').length
}

export function countOpenDeliverables(socialCampaigns) {
  return socialCampaigns.reduce((total, campaign) => total + campaign.checklist.filter((step) => !step.done).length, 0)
}

// Upcoming brand follow-ups and social campaign target dates, shown in the influencer calendar.
export function buildInfluencerItems(brandCrm, socialCampaigns, today) {
  const followUps = brandCrm
    .filter((brand) => brand.followUpDate && brand.status !== 'Passed')
    .map((brand) => ({
      id: `brand-${brand.id}`,
      date: parseIsoDate(brand.followUpDate),
      title: brand.brandName,
      subtitle: `Follow-up · ${brand.status}`,
      feeZar: brand.dealValue ? toZar(brand.dealValue, brand.dealCurrency) : null,
      status: brand.status,
    }))
  const campaigns = socialCampaigns.map((campaign) => ({
    id: `campaign-${campaign.id}`,
    date: parseIsoDate(campaign.targetDate),
    title: campaign.title,
    subtitle: `${campaign.platform} · target date`,
    feeZar: null,
    status: `${campaign.checklist.filter((step) => !step.done).length} steps open`,
  }))
  return [...followUps, ...campaigns].filter((item) => item.date >= today).sort((a, b) => a.date - b.date)
}
