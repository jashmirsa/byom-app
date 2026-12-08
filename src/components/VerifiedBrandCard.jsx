import { Copy, Globe, Mail, MapPin, MessageCircle, Pencil, Send } from 'lucide-react'
import VerifiedBadge from './VerifiedBadge'
import DeleteButton from './DeleteButton'
import SocialPlatformIcon from './SocialPlatformIcon'
import { useToast } from '../context/ToastContext'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../lib/classes'
import { toHref } from '../lib/media'

const LINK_CLASS =
  'inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.03] px-2.5 py-1.5 text-xs text-zinc-200 transition hover:border-white/30 hover:bg-white/10 hover:text-white'

const CATEGORY_TAG = 'rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-zinc-300'

function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('')
}

// One directory entry. Edit and delete render only when isAdminMode is true.
export default function VerifiedBrandCard({ brand, featured = false, isAdminMode = false, onPitch, onEdit, onDelete }) {
  const { notify } = useToast()
  const whatsappDigits = brand.contactPhone.replace(/\D/g, '')
  const instagram = brand.instagramHandle.replace(/^@/, '')

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(brand.contactEmail)
      notify('Email copied to clipboard')
    } catch {
      notify('Could not copy. Select the email and copy it manually.', 'error')
    }
  }

  return (
    <article
      className={`glass flex min-w-0 flex-col gap-4 rounded-2xl p-5 ${
        featured ? 'ring-1 ring-white/30 shadow-[0_0_40px_-14px_rgba(186,230,253,0.5)]' : ''
      } ${brand.isActive ? '' : 'opacity-60'}`}
    >
      <header className="flex items-start gap-3">
        <div
          className={`flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 p-2 ${
            brand.logoBackground === 'light' ? 'bg-white' : 'bg-zinc-950'
          }`}
        >
          {brand.logoUrl ? (
            <img src={brand.logoUrl} alt={`${brand.name} logo`} className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="font-display text-sm font-semibold text-zinc-300">{initials(brand.name)}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="font-display truncate text-base font-semibold text-white">{brand.name}</h3>
            {brand.isVerified && <VerifiedBadge className="h-4 w-4 text-accent" label={`${brand.name} is verified`} />}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className={CATEGORY_TAG}>{brand.category}</span>
            {brand.regionCity && (
              <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
                <MapPin className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                {brand.regionCity}
              </span>
            )}
            {isAdminMode && !brand.isActive && (
              <span className="rounded-full bg-amber-300/15 px-2 py-0.5 text-[10px] font-medium text-amber-200">Hidden</span>
            )}
          </div>
        </div>
      </header>

      {(brand.contactName || brand.contactEmail) && (
        <section className="flex flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
          {brand.contactName && (
            <p className="text-xs text-zinc-300">
              <span className="font-medium text-white">{brand.contactName}</span>
              {brand.contactRole && <span className="text-zinc-400"> · {brand.contactRole}</span>}
            </p>
          )}
          {brand.contactEmail ? (
            <div className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 shrink-0 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-xs text-zinc-200">{brand.contactEmail}</span>
              <button type="button" onClick={copyEmail} aria-label={`Copy email for ${brand.name}`} className={`${BUTTON_GHOST} px-2.5 py-1.5 text-xs`}>
                <Copy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Copy Email
              </button>
            </div>
          ) : (
            <p className="text-xs text-zinc-500">No direct email listed.</p>
          )}
        </section>
      )}

      {(brand.websiteUrl || instagram || whatsappDigits) && (
        <div className="flex flex-wrap gap-2">
          {brand.websiteUrl && (
            <a href={toHref(brand.websiteUrl)} target="_blank" rel="noreferrer" className={LINK_CLASS}>
              <Globe className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Website
            </a>
          )}
          {instagram && (
            <a href={`https://instagram.com/${instagram}`} target="_blank" rel="noreferrer" className={LINK_CLASS}>
              <SocialPlatformIcon platform="instagram" className="h-3.5 w-3.5" />
              @{instagram}
            </a>
          )}
          {whatsappDigits && (
            <a href={`https://wa.me/${whatsappDigits}`} target="_blank" rel="noreferrer" className={LINK_CLASS}>
              <MessageCircle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              WhatsApp
            </a>
          )}
        </div>
      )}

      {brand.pitchNote && (
        <aside className="rounded-xl border border-accent/20 bg-accent/[0.05] p-3">
          <p className="text-[10px] font-semibold tracking-[0.14em] text-accent uppercase">Insider pitch note</p>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">{brand.pitchNote}</p>
        </aside>
      )}

      <footer className="mt-auto flex items-center gap-2">
        <button type="button" onClick={onPitch} className={`${BUTTON_PRIMARY} flex-1`}>
          <Send className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          Pitch Brand
        </button>
        {isAdminMode && (
          <>
            <button type="button" onClick={onEdit} aria-label={`Edit ${brand.name}`} title="Edit" className={`${BUTTON_GHOST} px-3`}>
              <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <DeleteButton label={`Delete ${brand.name}`} onConfirm={onDelete} />
          </>
        )}
      </footer>
    </article>
  )
}
