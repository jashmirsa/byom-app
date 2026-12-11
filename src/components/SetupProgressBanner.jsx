import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Circle, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { loadJson, saveJson } from '../lib/storage'
import { getSetupSteps } from '../lib/profileBuilder'

// Shows how complete the profile is and links each missing step to its builder section.
// On Home it can be dismissed per user; the builder shows it without a dismiss button.
export default function SetupProgressBanner({ brandKit, pressKit, dismissible = false, compact = false }) {
  const { currentUser } = useAuth()
  const dismissKey = `byom-setup-banner-dismissed:${currentUser?.id ?? 'guest'}`
  const [dismissed, setDismissed] = useState(() => loadJson(dismissKey, false))
  const { steps, completed, percent } = getSetupSteps(brandKit, pressKit)

  if (completed === steps.length || (dismissible && dismissed)) return null

  const dismiss = () => {
    saveJson(dismissKey, true)
    setDismissed(true)
  }

  return (
    <section className="glass flex flex-col gap-4 rounded-2xl p-5" aria-label="Setup progress">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs tracking-wide text-zinc-400 uppercase">Setup progress</p>
          <p className="mt-1 text-sm font-semibold text-white">
            {percent}% complete. {completed} of {steps.length} steps done.
          </p>
        </div>
        {dismissible && (
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss setup progress"
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10" aria-hidden="true">
        <div className="h-full rounded-full bg-white transition-all" style={{ width: `${percent}%` }} />
      </div>

      <ul className={`grid gap-2 ${compact ? 'sm:grid-cols-2 xl:grid-cols-4' : 'sm:grid-cols-2'}`}>
        {steps.map((step) => (
          <li key={step.id}>
            <Link
              to={step.to}
              className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5 text-sm transition hover:border-white/25"
            >
              {step.done ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              ) : (
                <Circle className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
              )}
              <span className={step.done ? 'text-zinc-300' : 'text-white'}>{step.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
