import { Share2 } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useAccount } from '../context/AccountContext'
import { useToast } from '../context/ToastContext'
import { useNavigationOrder } from '../context/NavigationOrderContext'
import { ACCOUNT_TYPE_LABELS } from '../lib/accountLabels'
import { copyText } from '../lib/clipboard'

export default function ProfileHero() {
  const { isDJ, brandKit, currentUser } = useAccount()
  const { pathname } = useLocation()
  const { notify } = useToast()
  const activeSection = useNavigationOrder().resolvePath(pathname).section
  const heading = !activeSection || activeSection.id === 'overview' ? 'Dashboard' : activeSection.label
  const name = brandKit.displayName?.trim() ?? ''
  const firstName = name.split(' ')[0] || 'there'
  const initial = name.charAt(0).toUpperCase() || '?'
  const contactEmail = brandKit.bookingEmail || currentUser?.email || ''
  const shareLink = brandKit.username ? `${window.location.origin}/card/${brandKit.username}` : ''

  const handleShare = async () => {
    if (!shareLink) return notify('Set a username in your profile builder to share your card.', 'error')
    const copied = await copyText(shareLink)
    if (copied) notify('Profile link copied to clipboard')
    else notify('Could not copy the link. Copy it from the address above.', 'error')
  }

  return (
    <section aria-labelledby="hero-heading" className="flex flex-col gap-5">
      <div>
        <p className="text-[11px] tracking-[0.2em] text-zinc-300 uppercase md:text-xs">
          Account status : <span className="font-semibold text-[#22c55e]">Online</span>
        </p>
        <h1 id="hero-heading" className="mt-1 font-display text-3xl font-bold tracking-tight text-white uppercase md:text-5xl">
          {heading}
        </h1>
        <p className="mt-1 text-sm font-light tracking-[0.15em] text-zinc-200 uppercase md:text-base">
          Welcome {firstName}
        </p>
      </div>

      <div className="flex items-center gap-4">
        <div
          aria-hidden="true"
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 font-display text-2xl font-semibold text-white md:h-20 md:w-20"
        >
          {initial}
        </div>
        <div className="min-w-0 space-y-1 text-[11px] tracking-wide text-zinc-300 uppercase md:text-xs">
          <p>
            Occupation : <span className="font-semibold text-white">{isDJ ? ACCOUNT_TYPE_LABELS.dj : ACCOUNT_TYPE_LABELS.influencer}</span>
          </p>
          <p>
            Based in : <span className="font-semibold text-white">{brandKit.location || '—'}</span>
          </p>
          {contactEmail && <p className="normal-case tracking-normal text-zinc-400">{contactEmail}</p>}
          <button
            type="button"
            onClick={handleShare}
            disabled={!shareLink}
            className="mt-1 inline-flex items-center gap-1.5 font-semibold text-white underline-offset-4 transition hover:underline disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Share2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Share profile
          </button>
        </div>
      </div>
    </section>
  )
}
