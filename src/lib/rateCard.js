import { createId } from './media'

// Rates are stored in ZAR. formatMoney converts to USD for display when the card currency is USD.
export const RATE_CARD_FINISHES = [
  { value: 'obsidian', label: 'Obsidian Holographic' },
  { value: 'gold', label: 'Champagne Gold' },
  { value: 'titanium', label: 'Titanium Pearl' },
]

export const RATE_CARD_CURRENCIES = [
  { value: 'ZAR', label: 'ZAR (R)' },
  { value: 'USD', label: 'USD ($)' },
]

export const RATE_ROLES = { DJ: 'dj', INFLUENCER: 'influencer' }

// Colour palettes use hex and rgba only, so html2canvas can rasterise the card for PNG export.
export const FINISH_THEMES = {
  obsidian: {
    base: 'linear-gradient(135deg, #0E0F13 0%, #1B1D24 45%, #07080A 100%)',
    edge: 'rgba(255,255,255,0.22)',
    accent: '#E4E4E7',
    foil: 'linear-gradient(115deg, rgba(0,0,0,0) 15%, rgba(147,197,253,0.14) 32%, rgba(255,255,255,0.12) 44%, rgba(244,114,182,0.12) 56%, rgba(134,239,172,0.10) 68%, rgba(0,0,0,0) 82%)',
    sheen: 'rgba(255,255,255,0.22)',
  },
  gold: {
    base: 'linear-gradient(135deg, #17130B 0%, #3A2E17 45%, #0B0905 100%)',
    edge: 'rgba(230,200,140,0.40)',
    accent: '#E3C58A',
    foil: 'linear-gradient(115deg, rgba(0,0,0,0) 18%, rgba(253,230,138,0.18) 38%, rgba(255,247,214,0.22) 48%, rgba(251,191,36,0.10) 60%, rgba(0,0,0,0) 80%)',
    sheen: 'rgba(253,230,138,0.28)',
  },
  titanium: {
    base: 'linear-gradient(135deg, #3A3D44 0%, #1A1C21 50%, #4A4E57 100%)',
    edge: 'rgba(226,232,240,0.34)',
    accent: '#CBD5E1',
    foil: 'linear-gradient(115deg, rgba(0,0,0,0) 12%, rgba(186,230,253,0.16) 30%, rgba(255,255,255,0.20) 45%, rgba(216,180,254,0.14) 60%, rgba(0,0,0,0) 78%)',
    sheen: 'rgba(224,242,254,0.25)',
  },
}

export function createDefaultRateCard() {
  return {
    finish: 'obsidian',
    label: 'Official Rate Card 2026',
    currency: 'ZAR',
    validUntil: '2026-12-31',
    terms: '50% deposit secures the date. Balance due 7 days before the event. Travel and accommodation billed separately beyond 100 km.',
    services: {
      dj: [
        { id: 'svc-dj-1', title: 'Club / Bar Set (3 hrs)', deliverable: 'Guest set or residency night', rate: 4500 },
        { id: 'svc-dj-2', title: 'Private Event (4 hrs)', deliverable: 'Weddings, birthdays, corporate', rate: 6500 },
        { id: 'svc-dj-3', title: 'Festival Slot (60 min)', deliverable: 'Main or secondary stage', rate: 12000 },
        { id: 'svc-dj-4', title: 'Mix Production', deliverable: 'Studio-recorded mix with artwork', rate: 2500 },
      ],
      influencer: [
        { id: 'svc-inf-1', title: 'Instagram Reel', deliverable: '1 reel, 2 stories, 30-day share', rate: 3500 },
        { id: 'svc-inf-2', title: 'TikTok Creator Post', deliverable: '1 video with usage rights', rate: 2800 },
        { id: 'svc-inf-3', title: 'Event Coverage', deliverable: 'Live content and 10 edited clips', rate: 7500 },
        { id: 'svc-inf-4', title: 'Brand Ambassador (Monthly)', deliverable: '4 posts and 2 events', rate: 18000 },
      ],
    },
  }
}

// Fills in missing fields from older saved data while keeping user-edited services.
export function mergeRateCard(saved) {
  const base = createDefaultRateCard()
  if (!saved || typeof saved !== 'object') return base
  return {
    ...base,
    ...saved,
    services: {
      dj: Array.isArray(saved.services?.dj) ? saved.services.dj : base.services.dj,
      influencer: Array.isArray(saved.services?.influencer) ? saved.services.influencer : base.services.influencer,
    },
  }
}

export function createRateService() {
  return { id: createId('svc'), title: 'New service', deliverable: '', rate: 0 }
}

export function formatValidUntil(isoDate) {
  if (!isoDate) return ''
  const [year, month, day] = isoDate.split('-').map(Number)
  if (!year || !month || !day) return ''
  return new Date(year, month - 1, day).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
}
