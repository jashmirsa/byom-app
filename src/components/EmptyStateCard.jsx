import { Link } from 'react-router-dom'
import { BUTTON_PRIMARY } from '../lib/classes'

// Friendly placeholder for a list with no items yet. The action is optional.
export default function EmptyStateCard({ icon: Icon, title, description, actionLabel, actionTo }) {
  return (
    <div className="glass flex flex-col items-center gap-4 rounded-2xl px-6 py-12 text-center">
      {Icon && (
        <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/5">
          <Icon className="h-5 w-5 text-zinc-300" strokeWidth={1.5} aria-hidden="true" />
        </span>
      )}
      <div className="flex flex-col gap-1">
        <p className="font-display text-base font-semibold text-white">{title}</p>
        {description && <p className="max-w-sm text-sm text-zinc-300">{description}</p>}
      </div>
      {actionTo && (
        <Link to={actionTo} className={BUTTON_PRIMARY}>
          {actionLabel}
        </Link>
      )}
    </div>
  )
}
