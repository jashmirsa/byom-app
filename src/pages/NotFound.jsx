import { Link } from 'react-router-dom'
import { SearchX } from 'lucide-react'
import GlassCard from '../components/GlassCard'
import { DEFAULT_PATH } from '../data/navigation'

export default function NotFound() {
  return (
    <GlassCard className="flex flex-col items-center gap-4 py-20 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
        <SearchX className="h-6 w-6 text-zinc-200" strokeWidth={1.5} aria-hidden="true" />
      </div>
      <h2 className="text-xl text-white">Page not found</h2>
      <p className="text-sm text-zinc-400">The page you are looking for does not exist.</p>
      <Link
        to={DEFAULT_PATH}
        className="rounded-full border border-white/15 bg-white/10 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/15"
      >
        Back to Home
      </Link>
    </GlassCard>
  )
}
