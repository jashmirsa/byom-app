import { useState } from 'react'
import { Sparkles, TriangleAlert } from 'lucide-react'
import TextField from '../../components/TextField'
import VerifiedBadge from '../../components/VerifiedBadge'
import { useAppConfig } from '../../context/AppConfigContext'
import { SECTIONS } from '../../data/navigation'
import { BUTTON_PRIMARY } from '../../lib/classes'

const ICON_PRESETS = [
  { value: 'verified', label: 'Verified Blue Badge', render: () => <VerifiedBadge className="h-5 w-5" label="Verified Blue Badge" /> },
  { value: 'caution', label: 'Caution / Account Warning', render: () => <TriangleAlert className="h-5 w-5 text-amber-400" aria-hidden="true" /> },
  { value: 'sparkles', label: 'New Feature / Sparkles', render: () => <Sparkles className="h-5 w-5 text-accent" aria-hidden="true" /> },
  { value: 'none', label: 'None', render: () => <span className="text-xs text-zinc-500">--</span> },
]

const ROUTE_OPTIONS = SECTIONS.flatMap((section) =>
  section.pages
    .filter((page) => page.path && !page.hidden)
    .map((page) => ({ value: page.path, label: `${section.label} / ${page.label}` })),
)

// Admin editor for the spotlight shown in the homepage hero card.
export default function HeroPromoEditor() {
  const { heroPromo, saveHeroPromo } = useAppConfig()
  const [draft, setDraft] = useState(heroPromo)
  const [error, setError] = useState('')

  const routeOptions =
    draft.ctaRoute && !ROUTE_OPTIONS.some((option) => option.value === draft.ctaRoute)
      ? [...ROUTE_OPTIONS, { value: draft.ctaRoute, label: `Custom / ${draft.ctaRoute}` }]
      : ROUTE_OPTIONS

  const set = (key) => (event) => setDraft((current) => ({ ...current, [key]: event.target.value }))

  const handleSave = async (event) => {
    event.preventDefault()
    if (draft.enabled && !draft.title.trim()) {
      setError('Add a title before enabling the spotlight.')
      return
    }
    setError('')
    await saveHeroPromo(draft)
  }

  return (
    <section className="glass flex flex-col gap-5 rounded-2xl p-6">
      <div>
        <h2 className="text-sm font-semibold text-white">Homepage spotlight</h2>
        <p className="mt-1 text-xs text-zinc-400">
          Shown inside the Home hero card. Each user can dismiss it, and editing the copy shows it again.
        </p>
      </div>
      <form onSubmit={handleSave} className="flex flex-col gap-5" noValidate>
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <input
            type="checkbox"
            checked={draft.enabled}
            onChange={(event) => setDraft((current) => ({ ...current, enabled: event.target.checked }))}
            className="h-4 w-4 accent-white"
          />
          Show spotlight on Home
        </label>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm text-zinc-300">Spotlight icon</legend>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {ICON_PRESETS.map((preset) => {
              const active = draft.icon === preset.value
              return (
                <button
                  key={preset.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDraft((current) => ({ ...current, icon: preset.value }))}
                  className={`flex min-h-16 flex-col items-center justify-center gap-2 rounded-xl border px-2 py-3 text-center text-[11px] transition ${
                    active ? 'border-accent/50 bg-accent/10 text-white' : 'border-white/10 bg-white/[0.04] text-zinc-400 hover:text-white'
                  }`}
                >
                  <span className="flex h-5 items-center">{preset.render()}</span>
                  {preset.label}
                </button>
              )
            })}
          </div>
        </fieldset>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <TextField label="Badge text" value={draft.badgeText} onChange={set('badgeText')} placeholder="NEW FEATURE" />
          <TextField label="Title" value={draft.title} onChange={set('title')} placeholder="Verified Brand Directory Live" />
        </div>        <TextField label="Description" value={draft.description} onChange={set('description')} rows={2} />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <TextField label="Button label" value={draft.ctaLabel} onChange={set('ctaLabel')} placeholder="Explore Brands" />
          <label className="flex flex-col gap-1.5 text-sm text-zinc-300">
            Button route
            <select
              value={draft.ctaRoute}
              onChange={set('ctaRoute')}
              className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-white focus:border-accent/50 focus:outline-none"
            >
              <option value="">No button</option>
              {routeOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {error && (
          <p role="alert" className="text-sm text-rose-300">
            {error}
          </p>
        )}
        <div className="flex justify-end">
          <button type="submit" className={BUTTON_PRIMARY}>
            Save spotlight
          </button>
        </div>
      </form>
    </section>
  )
}
