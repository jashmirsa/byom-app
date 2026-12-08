import { Hourglass } from 'lucide-react'
import GlassCard from '../components/GlassCard'
import PageHeader from '../components/PageHeader'

export default function PlaceholderPage({ section, page }) {
  const Icon = page.icon

  return (
    <>
      <PageHeader eyebrow={section.label} title={page.label} description={page.description} />
      <GlassCard className="flex flex-col items-center gap-4 py-20 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
          <Icon className="h-6 w-6 text-zinc-200" strokeWidth={1.5} aria-hidden="true" />
        </div>
        <h3 className="text-lg text-white">{page.label}</h3>
        <p className="flex items-center gap-2 text-sm text-zinc-400">
          <Hourglass className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          Coming soon
        </p>
      </GlassCard>
    </>
  )
}
