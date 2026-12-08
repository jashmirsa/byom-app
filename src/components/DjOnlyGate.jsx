import { Lock } from 'lucide-react'
import { useAccount, ACCOUNT_TYPES } from '../context/AccountContext'
import GlassCard from './GlassCard'
import PageHeader from './PageHeader'

export default function DjOnlyGate({ page, children }) {
  const { isDJ, setAccountType } = useAccount()

  if (!page.djOnly || isDJ) return children

  return (
    <>
      <PageHeader eyebrow="Artist / DJ only" title={page.label} description={page.description} />
      <GlassCard className="flex flex-col items-center gap-4 py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
          <Lock className="h-6 w-6 text-zinc-200" strokeWidth={1.5} aria-hidden="true" />
        </div>
        <h3 className="text-lg text-white">This page is for Artist / DJ accounts</h3>
        <p className="max-w-md text-sm text-zinc-400">
          Switch to Artist / DJ mode to use {page.label}. Influencer mode hides Artist / DJ tools.
        </p>
        <button
          type="button"
          onClick={() => setAccountType(ACCOUNT_TYPES.DJ)}
          className="rounded-full border border-white/15 bg-white/10 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/15"
        >
          Switch to Artist / DJ mode
        </button>
      </GlassCard>
    </>
  )
}
