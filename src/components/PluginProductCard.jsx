import { Clock } from 'lucide-react'

export const BYO_DJ_LOGO = '/plugins/byo-dj/byo-dj-logo.png'
export const BYO_DJ_INSIGNIA = '/plugins/byo-dj/byo-dj-insignia.png'
export const PLATFORM_LABELS = { 'desktop-only': 'Desktop Studio', all: 'All platforms' }

const GRADIENT = 'linear-gradient(to top, #11151E 6%, rgba(17,21,30,0.72) 52%, rgba(11,14,20,0.18) 100%)'
const GRID_BACKDROP = {
  backgroundImage:
    'radial-gradient(circle at 78% 18%, rgba(99,102,241,0.22), transparent 55%), linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)',
  backgroundSize: '100% 100%, 32px 32px, 32px 32px',
}
const PILL = 'rounded-full border px-3 py-1 text-[11px] tracking-[0.15em] uppercase'
const STATUS_PILLS = {
  coming_soon: { label: 'Coming Soon', className: 'border-cyan-300/40 bg-gradient-to-r from-cyan-300/15 to-indigo-400/15 text-cyan-100' },
  owned: { label: 'Owned • Unlocked', className: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300' },
  pending: { label: 'Pending Approval', className: 'border-amber-300/30 bg-amber-300/10 text-amber-200' },
  ready: { label: 'Key Issued', className: 'border-amber-300/30 bg-amber-300/10 text-amber-200' },
  none: { label: 'Desktop Studio', className: 'border-slate-400/30 bg-slate-400/10 text-slate-300' },
}

export function priceLabel(listing) {
  if (listing.pricing_type !== 'paid') return 'FREE'
  const parts = []
  if (listing.price_zar != null) parts.push(`R${Number(listing.price_zar).toFixed(0)}`)
  if (listing.price_usd != null) parts.push(`$${Number(listing.price_usd).toFixed(0)}`)
  return parts.join(' / ') || 'PAID'
}

export function insigniaFor(listing) {
  return listing.insignia_url || (listing.slug === 'byo-dj' ? BYO_DJ_INSIGNIA : '')
}

export function logoFor(listing) {
  return listing.logo_url || (listing.slug === 'byo-dj' ? BYO_DJ_LOGO : '')
}

// Shared storefront card for the Plugin Hub and the public /plugins page.
// Coming Soon cards hide the children (buy and unlock actions) and show a status bar instead.
export default function PluginProductCard({ listing, state = 'none', children, className = '' }) {
  const isComingSoon = listing.release_status === 'coming_soon'
  const pill = STATUS_PILLS[isComingSoon ? 'coming_soon' : state] ?? STATUS_PILLS.none
  const banner = listing.banner_image_url
  const logo = logoFor(listing) || insigniaFor(listing)
  const logoHeight = Math.round(38 * ((listing.logo_scale || 100) / 100))
  const features = Array.isArray(listing.features) ? listing.features : []

  return (
    <article className={`flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#11151E]/80 shadow-xl shadow-black/30 backdrop-blur-xl ${className}`}>
      <div className="relative aspect-[16/9] overflow-hidden bg-[#0B0E14]">
        {banner ? (
          <img src={banner} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0" style={GRID_BACKDROP} aria-hidden="true" />
        )}
        <div
          className="absolute inset-0"
          style={{ background: GRADIENT, opacity: (listing.banner_gradient_opacity ?? 80) / 100 }}
          aria-hidden="true"
        />
        <span className={`absolute right-4 top-4 backdrop-blur-md ${PILL} ${pill.className}`}>{pill.label}</span>
        {logo && (
          <img
            src={logo}
            alt={`${listing.name} logo`}
            className="absolute bottom-4 left-5 object-contain"
            style={{ height: `${logoHeight}px`, maxWidth: '80%' }}
          />
        )}
      </div>

      <div className="flex flex-1 flex-col gap-4 p-6">
        <div>
          <h2 className="font-['Unbounded'] text-xl text-white">{listing.name}</h2>
          <p className="mt-1 text-xs tracking-[0.15em] text-zinc-500 uppercase">
            {!isComingSoon && listing.version ? `Version ${listing.version} • ` : ''}
            {PLATFORM_LABELS[listing.platform] ?? 'Desktop Studio'}
          </p>
        </div>
        {listing.tagline && <p className="text-sm text-zinc-300">{listing.tagline}</p>}
        {listing.description && <p className="line-clamp-3 text-sm leading-relaxed text-zinc-400">{listing.description}</p>}
        {features.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {features.map((feature) => (
              <li key={feature} className={`${PILL} border-white/10 text-zinc-300`}>{feature}</li>
            ))}
          </ul>
        )}

        <div className="mt-auto flex flex-col gap-4 pt-2">
          <p className="font-['Unbounded'] text-lg text-white">{isComingSoon ? 'Coming Soon' : priceLabel(listing)}</p>
          {isComingSoon ? (
            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-zinc-300">
              <Clock className="h-4 w-4 text-cyan-200" strokeWidth={1.75} aria-hidden="true" />
              This plugin is in development. Purchases open at release.
            </div>
          ) : (
            children
          )}
        </div>
      </div>
    </article>
  )
}
