import { Lock } from 'lucide-react'
import { useAppConfig } from '../context/AppConfigContext'

// Blocks a page when its feature switch is off. Applies to every user, admins included.
export default function FeatureGate({ pageId, children }) {
  const { isFeatureEnabled } = useAppConfig()

  if (isFeatureEnabled(pageId)) return <>{children}</>

  return (
    <div
      role="status"
      className="mx-auto mt-16 flex max-w-md flex-col items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-10 text-center backdrop-blur-xl"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-zinc-400">
        <Lock className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      </span>
      <h2 className="font-['Unbounded'] text-base font-semibold text-white">Feature temporarily disabled by Admin</h2>
      <p className="text-sm text-zinc-500">This module is switched off for now. Check back later.</p>
    </div>
  )
}
