import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ChevronDown, ChevronUp, Layers, Palette } from 'lucide-react'
import AdminWelcomeCard from '../../components/AdminWelcomeCard'
import AdminDeployBar from '../../components/AdminDeployBar'
import PageHeader from '../../components/PageHeader'
import { useAppConfig } from '../../context/AppConfigContext'
import { SECTIONS } from '../../data/navigation'
import { ACCENT_PRESETS, FEATURE_TOGGLES, isFeatureKeyEnabled } from '../../lib/appConfig'

const TILE_BASE =
  'group relative flex flex-col gap-3 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl transition duration-500 hover:-translate-y-0.5 hover:border-accent/40 hover:bg-white/[0.07]'

function StatCard({ icon: Icon, label, value, delay, mounted }) {
  return (
    <div
      className={`rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl transition duration-700 ${
        mounted ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
      }`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      <div className="flex items-center justify-between">
        <span className="text-[10px] tracking-wide text-zinc-500 uppercase">{label}</span>
        <Icon className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <p className="mt-3 font-['Unbounded'] text-2xl font-semibold text-white tabular-nums">{value}</p>
    </div>
  )
}

export default function AdminHome() {
  const { features, logoSrc, accentColor, saveAccent, setFeatureEnabled, hideTopGlassBar, saveHideTopGlassBar, showHeroFloatingCard, saveShowHeroFloatingCard } = useAppConfig()
  const [mounted, setMounted] = useState(false)
  const [modulesOpen, setModulesOpen] = useState(false)

  // Trigger the entrance animation after the first paint.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true))
    return () => cancelAnimationFrame(frame)
  }, [])

  const adminSection = SECTIONS.find((section) => section.adminOnly)
  const tiles = adminSection.pages.filter((page) => page.id !== 'admin-home')
  const liveModules = FEATURE_TOGGLES.filter((toggle) => isFeatureKeyEnabled(toggle.key, features)).length

  return (
    <>
      <PageHeader
        eyebrow="Admin Studio"
        title="Admin Home"
        description="Platform status and shortcuts to every admin tool."
      />

      <AdminDeployBar />

      <AdminWelcomeCard />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard icon={Palette} label="Accent" value={accentColor.toUpperCase()} delay={0} mounted={mounted} />
        <StatCard icon={Layers} label="Admin tools" value={tiles.length} delay={80} mounted={mounted} />
      </div>

      <div className="mt-6 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-xl">
        <img src={logoSrc} alt="" className="h-10 w-10 object-contain" />
        <p className="text-xs text-zinc-400">Logo and accent apply to every user immediately. Edit them in App Studio.</p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl">
          <p className="text-[10px] tracking-wide text-zinc-500 uppercase">Quick accent</p>
          <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Quick accent colour">
            {ACCENT_PRESETS.map((preset) => {
              const selected = accentColor.toLowerCase() === preset.value.toLowerCase()
              return (
                <button
                  key={preset.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={preset.label}
                  title={preset.label}
                  onClick={() => !selected && saveAccent(preset.value)}
                  className={`h-8 w-8 rounded-full border-2 transition ${selected ? 'scale-110 border-white' : 'border-white/20 hover:border-white/60'}`}
                  style={{ backgroundColor: preset.value }}
                />
              )
            })}
          </div>
          <p className="mt-3 text-xs text-zinc-500">Applies to every user. Fine-tune in App Studio.</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-zinc-200">Hide Top Frosted Glass Bar (All Pages)</p>
              <p className="mt-1 text-xs text-zinc-500">Applies to every user. Sidebar navigation stays available.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={hideTopGlassBar}
              aria-label="Hide Top Frosted Glass Bar (All Pages)"
              onClick={() => saveHideTopGlassBar(!hideTopGlassBar)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${hideTopGlassBar ? 'bg-accent' : 'bg-white/15'}`}
            >
              <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${hideTopGlassBar ? 'translate-x-5' : ''}`} />
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-zinc-200">Show Hero Floating Dashboard Card</p>
              <p className="mt-1 text-xs text-zinc-500">Landing page only. When off, the hero copy stays centred without the preview card.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={showHeroFloatingCard}
              aria-label="Show Hero Floating Dashboard Card"
              onClick={() => saveShowHeroFloatingCard(!showHeroFloatingCard)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${showHeroFloatingCard ? 'bg-accent' : 'bg-white/15'}`}
            >
              <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${showHeroFloatingCard ? 'translate-x-5' : ''}`} />
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl">
          <button
            type="button"
            onClick={() => setModulesOpen((open) => !open)}
            aria-expanded={modulesOpen}
            className="flex w-full items-center justify-between gap-3 p-5 text-left"
          >
            <span>
              <span className="block text-[10px] tracking-wide text-zinc-500 uppercase">Modules live</span>
              <span className="mt-1 block font-['Unbounded'] text-lg font-semibold text-white tabular-nums">
                {liveModules} / {FEATURE_TOGGLES.length}
              </span>
            </span>
            {modulesOpen ? <ChevronUp className="h-4 w-4 text-zinc-400" strokeWidth={1.75} aria-hidden="true" /> : <ChevronDown className="h-4 w-4 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />}
          </button>
          {modulesOpen && (
            <ul className="max-h-72 divide-y divide-white/5 overflow-y-auto border-t border-white/10 px-5">
              {FEATURE_TOGGLES.map((toggle) => {
                const enabled = isFeatureKeyEnabled(toggle.key, features)
                return (
                  <li key={toggle.key} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="text-sm text-zinc-200">{toggle.label}</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() => setFeatureEnabled(toggle.key, !enabled)}
                      className={`relative h-5 w-9 shrink-0 rounded-full border transition ${enabled ? 'border-accent/60 bg-accent/30' : 'border-white/15 bg-white/5'}`}
                    >
                      <span className={`absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white transition ${enabled ? 'left-[18px]' : 'left-0.5'}`} />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>

      <h2 className="mt-8 mb-3 font-['Unbounded'] text-sm font-semibold text-white">Shortcuts</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {tiles.map((page, index) => {
          const Icon = page.icon
          return (
            <Link
              key={page.id}
              to={page.path}
              className={TILE_BASE}
              style={{
                transitionDelay: `${index * 60}ms`,
                opacity: mounted ? 1 : 0,
                transform: mounted ? 'translateY(0)' : 'translateY(12px)',
              }}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-accent transition group-hover:scale-105">
                <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white">{page.label}</span>
                <ArrowUpRight className="h-4 w-4 text-zinc-500 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="text-xs leading-relaxed text-zinc-500">{page.description}</span>
            </Link>
          )
        })}
      </div>
    </>
  )
}
