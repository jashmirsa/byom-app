import { useState } from 'react'
import { Lock, Zap } from 'lucide-react'
import { useDjPlugin } from '../context/DjPluginContext'
import { useAuth } from '../context/AuthContext'
import GlassCard from './GlassCard'
import AdminUnlockManager from './dj-prep/AdminUnlockManager'

export default function DjPluginGate({ children }) {
  const { pluginStatus, loading } = useDjPlugin()
  const { isAdmin } = useAuth()
  const [showAdminDrawer, setShowAdminDrawer] = useState(false)

  const isUnlocked = pluginStatus?.dj_prep_unlocked ?? false

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-sm text-zinc-400">Checking DJ Prep access...</div>
      </div>
    )
  }

  if (isUnlocked) {
    return (
      <>
        {children}
        {isAdmin && (
          <button
            onClick={() => setShowAdminDrawer(true)}
            className="fixed bottom-6 right-6 flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-white/5 backdrop-blur-xl transition hover:bg-white/10"
            title="Admin Unlock Manager"
          >
            <Zap className="h-5 w-5 text-accent" strokeWidth={2} />
          </button>
        )}
        {showAdminDrawer && <AdminUnlockManager onClose={() => setShowAdminDrawer(false)} />}
      </>
    )
  }

  // Paywall UI when not unlocked. The workspace is intentionally NOT rendered here so it cannot be reached via the DOM.
  return (
    <div className="relative h-screen w-full overflow-hidden bg-zinc-900/40 backdrop-blur-xl">
      <div className="absolute inset-0 bg-[#070709]" aria-hidden="true" />

      <div className="relative z-50 flex h-full items-center justify-center px-4">
        <GlassCard className="max-w-md space-y-6 text-center">
          <div className="flex justify-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-accent/30 bg-accent/10 backdrop-blur">
              <Lock className="h-8 w-8 text-accent" strokeWidth={1.5} />
            </div>
          </div>

          <div>
            <h2 className="font-display text-2xl font-bold text-white">BYOM DJ</h2>
            <p className="mt-1 text-sm text-zinc-400">Prepare for Gig</p>
          </div>

          <p className="text-sm text-zinc-300">
            Unlock the professional gig preparation studio. Organize crates, prep tracks, mark hot cues, and master deck control before your performance.
          </p>

          <div className="space-y-3">
            <button
              type="button"
              className="w-full rounded-xl border border-accent/50 bg-accent/20 px-4 py-3 font-medium text-accent transition hover:bg-accent/30 hover:border-accent/80"
            >
              Request Plugin Access
            </button>
            <button
              type="button"
              className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 font-medium text-zinc-300 transition hover:bg-white/10"
            >
              Learn More
            </button>
          </div>

          {isAdmin && (
            <button
              onClick={() => setShowAdminDrawer(true)}
              className="mt-4 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-400 transition hover:bg-white/10"
            >
              Admin: Unlock for User
            </button>
          )}
        </GlassCard>
      </div>
      {showAdminDrawer && isAdmin && <AdminUnlockManager onClose={() => setShowAdminDrawer(false)} />}
    </div>
  )
}
