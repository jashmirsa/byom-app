import { useState } from 'react'
import { Lightbulb, X } from 'lucide-react'
import { loadJson, saveJson } from '../lib/storage'
import { BUTTON_GHOST } from '../lib/classes'

const DISMISSED_KEY = 'byom-tip-dismissed'

export default function ByomTipPill({ tip, guideId, onOpenHelp }) {
  const [dismissed, setDismissed] = useState(() => loadJson(DISMISSED_KEY, []).includes(guideId))

  if (dismissed) return null

  const dismiss = () => {
    saveJson(DISMISSED_KEY, [...new Set([...loadJson(DISMISSED_KEY, []), guideId])])
    setDismissed(true)
  }

  return (
    <div role="note" className="glass mb-5 flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5">
        <Lightbulb className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
      </span>
      <p className="min-w-0 flex-1 text-sm text-zinc-200">
        <span className="mr-1.5 font-display text-[10px] tracking-[0.15em] text-zinc-500 uppercase">Tip</span>
        {tip}
      </p>
      <div className="flex w-full items-center gap-2 sm:w-auto">
        <button type="button" onClick={() => onOpenHelp?.(guideId)} className={`${BUTTON_GHOST} flex-1 px-3 py-2 text-xs sm:flex-none`}>
          See Guide
        </button>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss tip"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
        >
          <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
