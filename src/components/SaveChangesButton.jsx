import { Check, Loader2, Save } from 'lucide-react'

// Shared Save Changes button. Shows Saving..., Saved, or the normal label depending on the save status.
export default function SaveChangesButton({ status, dirty, onClick, className = '' }) {
  const saving = status === 'saving'
  const saved = status === 'saved' && !dirty
  const Icon = saving ? Loader2 : saved ? Check : Save

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={saving || (!dirty && saved)}
      className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition disabled:cursor-default ${
        saved
          ? 'border-emerald-300/40 bg-emerald-500/15 text-emerald-100'
          : 'border-white bg-white text-zinc-950 hover:bg-zinc-200 disabled:opacity-60'
      } ${className}`}
    >
      <Icon className={`h-4 w-4 ${saving ? 'animate-spin' : ''}`} strokeWidth={1.75} aria-hidden="true" />
      {saving ? 'Saving...' : saved ? 'Saved' : 'Save Changes'}
    </button>
  )
}
