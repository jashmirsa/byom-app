import { addDays, startOfToday, toIsoDate } from '../lib/format'

// Relative dates keep the mock schedule meaningful whenever the app is opened.
const at = (offset) => toIsoDate(addDays(startOfToday(), offset))

export const profile = {
  name: 'Jashmir',
  username: 'jashmir',
  email: 'jashmir@pianoland.co.za',
  location: 'Durban, South Africa',
  tagline: {
    dj: 'Afro-house and deep textures DJ',
    influencer: 'Lifestyle and music creator',
  },
  bio: 'Blending soulful grooves with late-night energy for venues, festivals and brand partners.',
}

export const cardStats = {
  dj: [
    { label: 'Gigs booked', value: '24' },
    { label: 'Mixes live', value: '12' },
    { label: 'Venues', value: '38' },
  ],
  influencer: [
    { label: 'Campaigns', value: '18' },
    { label: 'Avg. engagement', value: '4.2%' },
    { label: 'Brand partners', value: '9' },
  ],
}

export const cardReadiness = {
  dj: [
    { label: 'Media kit ready', value: 82 },
    { label: 'Calendar filled', value: 64 },
    { label: 'Invoices on time', value: 92 },
  ],
  influencer: [
    { label: 'Media kit ready', value: 74 },
    { label: 'Rate card set', value: 58 },
    { label: 'Invoices on time', value: 88 },
  ],
}

// Seed data for the Booking Planner; BookingContext persists edits to localStorage after first load.
export const gigs = [
  {
    id: 'gig-1',
    eventName: 'Friday Deep Session',
    venue: 'Harbour Lounge',
    city: 'Durban',
    date: at(2),
    time: '22:00',
    promoterName: 'Lerato Ndlovu Events',
    promoterPhone: '+27 11 555 0199',
    promoterEmail: 'lerato@ndlovu-events.example.com',
    fee: 8500,
    currency: 'ZAR',
    status: 'Confirmed',
    notes: 'Deep house set, two hours. Soundcheck at 20:30.',
  },
  {
    id: 'gig-2',
    eventName: 'Sunset Warehouse Set',
    venue: 'Warehouse 17',
    city: 'Durban',
    date: at(5),
    time: '18:00',
    promoterName: 'Sipho Dlamini',
    promoterPhone: '+27 31 555 0163',
    promoterEmail: '',
    fee: 12000,
    currency: 'ZAR',
    status: 'Pending',
    notes: 'Deposit of R6 000 due seven days before the gig.',
  },
  {
    id: 'gig-3',
    eventName: 'Rooftop Brand Night',
    venue: 'Skyline Rooftop',
    city: 'Johannesburg',
    date: at(12),
    time: '20:00',
    promoterName: 'Lerato Ndlovu Events',
    promoterPhone: '+27 11 555 0199',
    promoterEmail: 'lerato@ndlovu-events.example.com',
    fee: 15000,
    currency: 'ZAR',
    status: 'Deposit Paid',
    notes: 'Corporate activation. Client supplies sound system.',
  },
  {
    id: 'gig-4',
    eventName: 'Winter Opening',
    venue: 'Midnight Pier Club',
    city: 'Durban',
    date: at(-9),
    time: '21:00',
    promoterName: 'Sipho Dlamini',
    promoterPhone: '+27 31 555 0163',
    promoterEmail: '',
    fee: 9000,
    currency: 'ZAR',
    status: 'Confirmed',
    notes: '',
  },
]

// Venues, festivals and promoters the user books with.
export const contacts = [
  {
    id: 'contact-1',
    name: 'Harbour Lounge',
    type: 'Club',
    city: 'Durban',
    phone: '+27 31 555 0101',
    email: 'bookings@harbour-lounge.example.com',
    pastBookings: 14,
    notes: 'Prefers deep house. Load-in by 20:00.',
  },
  {
    id: 'contact-2',
    name: 'Warehouse 17',
    type: 'Club',
    city: 'Durban',
    phone: '+27 31 555 0142',
    email: 'hello@warehouse17.example.com',
    pastBookings: 6,
    notes: 'Monthly sunset series. Deposit required.',
  },
  {
    id: 'contact-3',
    name: 'Coastline Festival',
    type: 'Festival',
    city: 'Ballito',
    phone: '+27 32 555 0188',
    email: 'lineup@coastline.example.com',
    pastBookings: 2,
    notes: 'Artist applications open each March.',
  },
  {
    id: 'contact-4',
    name: 'Lerato Ndlovu Events',
    type: 'Promoter',
    city: 'Johannesburg',
    phone: '+27 11 555 0199',
    email: 'lerato@ndlovu-events.example.com',
    pastBookings: 9,
    notes: 'Books rooftop and corporate sets.',
  },
]

export const campaigns = [
  {
    id: 'camp-1',
    date: at(3),
    title: 'Northwind Audio',
    subtitle: 'Headphones launch · 2 Reels + 1 Story',
    fee: 6500,
    status: 'Contract signed',
  },
  {
    id: 'camp-2',
    date: at(6),
    title: 'Ruby Roast Coffee',
    subtitle: 'Morning routine series · 3x TikTok',
    fee: 4000,
    status: 'Awaiting brief',
  },
  {
    id: 'camp-3',
    date: at(11),
    title: 'Atlas Sneakers',
    subtitle: 'Summer drop · 1x YouTube integration',
    fee: 9500,
    status: 'In negotiation',
  },
]

// Invoice alerts are derived from InvoiceContext in QuickActions, so they are not seeded here.
export const initialAlerts = [
  {
    id: 'alert-brief',
    kind: 'contract',
    severity: 'medium',
    roles: ['influencer'],
    title: 'Campaign brief still missing',
    detail: 'Ruby Roast Coffee · content due in 9 days',
    amount: null,
    actionLabel: 'Open pitch',
    actionTo: '/networking/draft-pitch',
  },
  {
    id: 'alert-contract-renewal',
    kind: 'contract',
    severity: 'medium',
    roles: ['dj', 'influencer'],
    title: 'Contract renewal due',
    detail: 'Northwind Audio · expires in 4 days',
    amount: null,
    actionLabel: 'Review contract',
    actionTo: '/invoices/templates',
  },
  {
    id: 'alert-usage-rights',
    kind: 'contract',
    severity: 'low',
    roles: ['dj', 'influencer'],
    title: 'Usage rights review',
    detail: 'Atlas Sneakers · signature needed',
    amount: null,
    actionLabel: 'Review contract',
    actionTo: '/invoices/templates',
  },
]

export const initialLinks = [
  { id: 'link-press', label: 'Press kit (PDF)', url: 'https://example.com/press-kit.pdf', category: 'Press' },
  { id: 'link-rider', label: 'Technical rider', url: 'https://example.com/rider', category: 'Booking' },
  { id: 'link-streaming', label: 'Streaming profile', url: 'https://example.com/artist-profile', category: 'Social' },
  { id: 'link-payments', label: 'Payment portal', url: 'https://example.com/pay', category: 'Payments' },
]

export const linkCategories = ['Booking', 'Press', 'Social', 'Payments', 'Other']

export const notifications = [
  { id: 'n-1', type: 'booking', title: 'New enquiry from The Sky Lounge', time: '2h ago', read: false },
  { id: 'n-2', type: 'booking', title: 'Deposit received for Old Biscuit Mill', time: '1d ago', read: false },
  { id: 'n-3', type: 'system', title: 'Media kit template updated', time: '3d ago', read: true },
  { id: 'n-4', type: 'system', title: 'Welcome to B.Y.O.M', time: '1w ago', read: true },
]
