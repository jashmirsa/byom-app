import { useState } from 'react'
import { Trash2 } from 'lucide-react'

const ICON_BUTTON =
  'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.03] text-zinc-300 transition hover:border-white/30 hover:bg-white/10 hover:text-white'
const PILL_BUTTON = 'rounded-full px-2.5 py-1 text-[11px] font-medium transition'

// Icon button that asks for an inline confirmation before calling onConfirm.
export default function DeleteButton({ label, onConfirm }) {
  const [confirming, setConfirming] = useState(false)

  if (!confirming) {
    return (
      <button type="button" aria-label={label} title={label} onClick={() => setConfirming(true)} className={ICON_BUTTON}>
        <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      </button>
    )
  }

  return (
    <div
      role="group"
      aria-label={`Confirm ${label.toLowerCase()}`}
      className="flex shrink-0 items-center gap-1 rounded-full border border-white/20 bg-zinc-950/80 p-1 backdrop-blur-xl"
    >
      <span className="px-1.5 text-[11px] text-zinc-300">Confirm?</span>
      <button type="button" onClick={onConfirm} className={`${PILL_BUTTON} bg-white text-zinc-950 hover:bg-zinc-200`}>
        Delete
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className={`${PILL_BUTTON} border border-white/20 bg-white/10 text-zinc-200 hover:bg-white/20`}
      >
        Cancel
      </button>
    </div>
  )
}
