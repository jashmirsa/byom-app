import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, BookOpen, Check, ChevronDown, Lightbulb, Search, Target, Trophy } from 'lucide-react'
import GlassCard from '../../components/GlassCard'
import { GUIDE_CATEGORIES, HELP_GUIDES, getGuidePath } from '../../data/helpGuidesData'
import { findPageById } from '../../data/navigation'
import { useGuideMastery } from '../../hooks/useGuideMastery'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../../lib/classes'

const PILL_ACTIVE = 'border-white bg-white text-zinc-950'
const PILL_IDLE = 'border-white/20 bg-white/10 text-zinc-200 hover:bg-white/20'
const LEARNED_BUTTON = 'border-accent/40 bg-accent/10 text-accent hover:bg-accent/20'

function matchesQuery(guide, query) {
  if (!query) return true
  const haystack = [
    guide.title,
    guide.feature,
    guide.summary,
    guide.proTip,
    ...guide.buttons,
    ...guide.steps.flatMap((step) => [step.title, step.body]),
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(query)
}

function getMasteryLabel(learned, total) {
  if (learned === 0) return 'Ready when you are'
  if (learned === total) return 'Manager mastered'
  return 'Building momentum'
}

function GuideCard({ guide, expanded, learned, onToggleExpanded, onOpenFeature, onToggleLearned }) {
  const Icon = findPageById(guide.pageId)?.icon ?? BookOpen
  const path = getGuidePath(guide)
  const panelId = `guide-panel-${guide.id}`

  return (
    <div className={`glass rounded-3xl transition ${expanded ? 'ring-1 ring-white/15' : ''}`}>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={() => onToggleExpanded(guide.id)}
        className="flex w-full items-center gap-4 rounded-3xl p-5 text-left md:p-6"
      >
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${
            learned ? 'border-accent/40 bg-accent/10 text-accent' : 'border-white/10 bg-white/5 text-zinc-300'
          }`}
        >
          {learned ? (
            <Check className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
          ) : (
            <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2 text-[10px] tracking-[0.2em] text-zinc-500 uppercase">
            {guide.category}
            {guide.djOnly && <span className="rounded border border-white/10 px-1 py-px tracking-wide">DJ</span>}
          </span>
          <span className="mt-1 block font-display text-base text-white md:text-lg">{guide.title}</span>
          <span className="mt-1 block text-sm text-zinc-400">{guide.summary}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform ${expanded ? 'rotate-180' : ''}`}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </button>

      {expanded && (
        <div id={panelId} className="border-t border-white/10 px-5 pt-5 pb-6 md:px-6">
          <ol className="grid gap-3 md:grid-cols-3">
            {guide.steps.map((step, index) => (
              <li key={step.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <span className="font-display text-2xl text-white/30">{String(index + 1).padStart(2, '0')}</span>
                <p className="mt-2 text-sm font-semibold text-white">{step.title}</p>
                <p className="mt-1 text-sm text-zinc-400">{step.body}</p>
              </li>
            ))}
          </ol>

          <div className="mt-4 flex gap-3 rounded-2xl border border-accent/25 bg-accent/[0.06] p-4">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <p className="font-display text-[11px] tracking-[0.15em] text-accent uppercase">Manager Pro Tip</p>
              <p className="mt-1 text-sm text-zinc-200">{guide.proTip}</p>
            </div>
          </div>

          {guide.buttons.length > 0 && (
            <p className="mt-4 text-xs text-zinc-500">
              Look for: <span className="text-zinc-300">{guide.buttons.join(' · ')}</span>
            </p>
          )}

          <div className="mt-5 flex flex-wrap gap-3">
            {path && (
              <button type="button" onClick={() => onOpenFeature(path)} className={BUTTON_PRIMARY}>
                Open {guide.feature}
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              aria-pressed={learned}
              onClick={() => onToggleLearned(guide.id)}
              className={`${BUTTON_GHOST} ${learned ? LEARNED_BUTTON : ''}`}
            >
              {learned ? (
                <>
                  <Check className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  Marked as learned
                </>
              ) : (
                'Mark as learned'
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function HelpGuideTab() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const requestedGuide = searchParams.get('guide')
  const { learnedIds, toggleLearned } = useGuideMastery()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [openId, setOpenId] = useState(requestedGuide)

  // Deep links from ByomTipPill expand the requested guide and scroll to it.
  useEffect(() => {
    if (!requestedGuide) return
    setOpenId(requestedGuide)
    setQuery('')
    setCategory('All')
    document.getElementById(`guide-${requestedGuide}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [requestedGuide])

  const learnedSet = useMemo(() => new Set(learnedIds), [learnedIds])
  const total = HELP_GUIDES.length
  const learnedCount = HELP_GUIDES.filter((guide) => learnedSet.has(guide.id)).length
  const percent = total ? Math.round((learnedCount / total) * 100) : 0

  const normalizedQuery = query.trim().toLowerCase()
  const visibleGuides = HELP_GUIDES.filter(
    (guide) => (category === 'All' || guide.category === category) && matchesQuery(guide, normalizedQuery),
  )

  const clearFilters = () => {
    setQuery('')
    setCategory('All')
  }

  const toggleExpanded = (guideId) => {
    setOpenId((current) => (current === guideId ? null : guideId))
  }

  return (
    <>
      <GlassCard className="mb-6 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-[0.2em] text-zinc-500 uppercase">Help & Guides</p>
          <h2 className="mt-1 font-display text-2xl text-white md:text-3xl">Run the business like a pro</h2>
          <p className="mt-2 max-w-xl text-sm text-zinc-400">
            Short walkthroughs for every feature, with industry tips from working managers. Expand a guide to start.
          </p>
        </div>

        <div className="w-full md:w-80 md:shrink-0">
          <div className="mb-2 flex items-center justify-between gap-3 text-xs">
            <span className="font-display text-sm text-white">
              {learnedCount} of {total} workflows mastered
            </span>
            <span className="text-zinc-400">{percent}%</span>
          </div>
          <div
            role="progressbar"
            aria-label="Workflows mastered"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={learnedCount}
            className="h-2.5 overflow-hidden rounded-full bg-white/10"
          >
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{ width: `${percent}%`, background: 'linear-gradient(90deg, var(--byom-accent), #ffffff)' }}
            />
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-zinc-400">
            {learnedCount === total ? (
              <Trophy className="h-3.5 w-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Target className="h-3.5 w-3.5 text-zinc-500" strokeWidth={1.75} aria-hidden="true" />
            )}
            {getMasteryLabel(learnedCount, total)}
          </p>
        </div>
      </GlassCard>

      <div className="mb-5 flex flex-col gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" strokeWidth={1.75} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search steps, buttons or pro tips"
            aria-label="Search guides"
            className={`${FIELD_INPUT} pl-10`}
          />
        </div>
        <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2">
          {GUIDE_CATEGORIES.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={category === option}
              onClick={() => setCategory(option)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${category === option ? PILL_ACTIVE : PILL_IDLE}`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {visibleGuides.length === 0 ? (
        <GlassCard className="flex flex-col items-center gap-4 py-12 text-center">
          <p className="text-sm text-zinc-300">No guides match your search.</p>
          <button type="button" onClick={clearFilters} className={BUTTON_GHOST}>
            Clear filters
          </button>
        </GlassCard>
      ) : (
        <ul className="space-y-3">
          {visibleGuides.map((guide) => (
            <li key={guide.id} id={`guide-${guide.id}`}>
              <GuideCard
                guide={guide}
                expanded={openId === guide.id}
                learned={learnedSet.has(guide.id)}
                onToggleExpanded={toggleExpanded}
                onOpenFeature={navigate}
                onToggleLearned={toggleLearned}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
