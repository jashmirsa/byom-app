import { Copy, Link as LinkIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useToast } from '../context/ToastContext'
import { copyText } from '../lib/clipboard'
import { builderLink } from '../lib/profileBuilder'

const COPY_BUTTON =
  'inline-flex shrink-0 items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-white/[0.06] hover:text-white'

// Copies the public card or EPK link for a username. Falls back to the builder when no username is set.
export default function QuickCopyLinks({ username, className = '' }) {
  const { notify } = useToast()

  if (!username) {
    return (
      <Link to={builderLink('identity', 'home')} className={`${COPY_BUTTON} ${className}`}>
        <LinkIcon className="h-4 w-4" />
        Set a username
      </Link>
    )
  }

  const origin = window.location.origin
  const copy = async (path, label) => {
    const copied = await copyText(`${origin}${path}`)
    notify(copied ? `${label} link copied` : `Could not copy the ${label.toLowerCase()} link`, copied ? undefined : 'error')
  }

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      <button type="button" onClick={() => copy(`/card/${username}`, 'Card')} className={COPY_BUTTON}>
        <Copy className="h-4 w-4" />
        Copy Card Link
      </button>
      <button type="button" onClick={() => copy(`/epk/${username}`, 'EPK')} className={COPY_BUTTON}>
        <Copy className="h-4 w-4" />
        Copy EPK Link
      </button>
    </div>
  )
}
