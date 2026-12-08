import { Share2 } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useAccount } from '../context/AccountContext'
import { useToast } from '../context/ToastContext'
import { useNavigationOrder } from '../context/NavigationOrderContext'
import { profile } from '../data/mockData'
import { ACCOUNT_TYPE_LABELS } from '../lib/accountLabels'

export const SHARE_LINK = `${window.location.origin}/card/${profile.username}`

export default function ProfileHero() {
  const { isDJ } = useAccount()
  const { pathname } = useLocation()
  const { notify } = useToast()
  const activeSection = useNavigationOrder().resolvePath(pathname).section
  const heading = !activeSection || activeSection.id === 'overview' ? 'Dashboard' : activeSection.label
  const firstName = profile.name.split(' ')[0]
  const initial = profile.name.charAt(0)

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(SHARE_LINK)
      notify('Profile link copied to clipboard')
    } catch {
      notify('Could not copy the link. Copy it from the address above.', 'error')
    }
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
            Based in : <span className="font-semibold text-white">{profile.location}</span>
          </p>
          <p className="normal-case tracking-normal text-zinc-400">{profile.email}</p>
          <button
            type="button"
            onClick={handleShare}
            className="mt-1 inline-flex items-center gap-1.5 font-semibold text-white underline-offset-4 transition hover:underline"
          >
            <Share2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Share profile
          </button>
        </div>
      </div>
    </section>
  )
}
