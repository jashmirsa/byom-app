import { Lock } from 'lucide-react'
import { useAccount } from '../context/AccountContext'
import GlassCard from './GlassCard'
import PageHeader from './PageHeader'

export default function DjOnlyGate({ page, children }) {
  const { isDJ } = useAccount()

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
          This feature is only available for Artist / DJ accounts. Your account is registered as an Influencer account and cannot be changed.
        </p>
      </GlassCard>
    </>
  )
}
