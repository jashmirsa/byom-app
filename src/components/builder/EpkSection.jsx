import { Plus, Trash2 } from 'lucide-react'
import GlassCard from '../GlassCard'
import Segmented from '../Segmented'
import TextField from '../TextField'
import { useAccount } from '../../context/AccountContext'
import { useMedia } from '../../context/MediaContext'
import { BUTTON_GHOST, FIELD_INPUT } from '../../lib/classes'
import { CARD_VISIBILITY_LABELS } from '../../lib/brandKit'
import { PRESS_THEMES, createId } from '../../lib/media'

function VisibilityRow({ label, visible, onToggle }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
      <span className="text-sm text-zinc-200">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={visible}
        aria-label={label}
        onClick={onToggle}
        className={`relative h-6 w-11 shrink-0 rounded-full border transition ${
          visible ? 'border-white/30 bg-white' : 'border-white/10 bg-white/5'
        }`}
      >
        <span
          className={`absolute top-[3px] h-4 w-4 rounded-full transition-all ${
            visible ? 'left-[23px] bg-zinc-950' : 'left-[3px] bg-zinc-500'
          }`}
        />
      </button>
    </div>
  )
}

// Section 4: EPK copy (bio, stats, theme) and the public card sections. Share and export actions sit in the preview column.
export default function EpkSection({ visibilityDraft, setVisibilityDraft }) {
  const { isDJ } = useAccount()
  const { pressKit, updatePressKit } = useMedia()
  const role = isDJ ? 'dj' : 'influencer'
  const highlights = pressKit.highlights[role] ?? []

  const field = (key) => (event) => updatePressKit({ [key]: event.target.value })
  const setHighlights = (next) => updatePressKit({ highlights: { ...pressKit.highlights, [role]: next } })
  const updateHighlight = (id, patch) =>
    setHighlights(highlights.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  const addHighlight = () => setHighlights([...highlights, { id: createId('hl'), label: '', value: '' }])
  const removeHighlight = (id) => setHighlights(highlights.filter((item) => item.id !== id))

  const visibilityKeys = Object.keys(CARD_VISIBILITY_LABELS).filter((key) => isDJ || key !== 'featuredMixes')

  return (
    <section id="builder-epk" className="scroll-mt-28 flex flex-col gap-6">
      <GlassCard>
        <h3 className="mb-1 text-sm font-semibold text-white">4. EPK & Share</h3>
        <p className="mb-5 text-xs text-zinc-500">Press copy for your EPK. Name, bio, genres and links come from sections 1 to 3.</p>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <TextField
            label="Short bio"
            value={pressKit.shortBio}
            onChange={field('shortBio')}
            rows={2}
            wide
            placeholder="One line for listings"
          />
        </div>
      </GlassCard>

      <GlassCard>
        <h3 className="mb-1 text-sm font-semibold text-white">{isDJ ? 'Highlights' : 'Audience stats'}</h3>
        <p className="mb-4 text-xs text-zinc-400">
          {isDJ ? 'Key numbers such as gigs booked or venues played.' : 'Campaigns, engagement and brand partnerships.'}
        </p>
        <div className="flex flex-col gap-3">
          {highlights.map((item) => (
            <div key={item.id} className="grid grid-cols-[1fr_7rem_auto] items-center gap-2">
              <input
                aria-label="Stat label"
                value={item.label}
                onChange={(event) => updateHighlight(item.id, { label: event.target.value })}
                className={FIELD_INPUT}
                placeholder="Label"
              />
              <input
                aria-label="Stat value"
                value={item.value}
                onChange={(event) => updateHighlight(item.id, { value: event.target.value })}
                className={FIELD_INPUT}
                placeholder="Value"
              />
              <button type="button" onClick={() => removeHighlight(item.id)} aria-label="Remove stat" className={`${BUTTON_GHOST} px-3`}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
          <div>
            <button type="button" onClick={addHighlight} className={BUTTON_GHOST}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add stat
            </button>
          </div>
        </div>
      </GlassCard>

      <GlassCard>
        <h3 className="mb-4 text-sm font-semibold text-white">PDF & display</h3>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <p className="text-xs tracking-[0.14em] text-zinc-500 uppercase">PDF theme</p>
            <Segmented label="PDF theme" options={PRESS_THEMES} value={pressKit.theme} onChange={(theme) => updatePressKit({ theme })} />
          </div>
          {isDJ && (
            <button
              type="button"
              aria-pressed={pressKit.showFeaturedMixes}
              onClick={() => updatePressKit({ showFeaturedMixes: !pressKit.showFeaturedMixes })}
              className={`${BUTTON_GHOST} w-fit`}
            >
              {pressKit.showFeaturedMixes ? 'Featured mixes shown' : 'Featured mixes hidden'}
            </button>
          )}
        </div>
      </GlassCard>

      <GlassCard>
        <h3 className="mb-1 text-sm font-semibold text-white">Public card sections</h3>
        <p className="mb-4 text-xs text-zinc-500">Choose what visitors see on your public card. Saved with the rest of the builder.</p>
        <div className="flex flex-col gap-3">
          {visibilityKeys.map((key) => (
            <VisibilityRow
              key={key}
              label={CARD_VISIBILITY_LABELS[key]}
              visible={visibilityDraft[key]}
              onToggle={() => setVisibilityDraft((current) => ({ ...current, [key]: !current[key] }))}
            />
          ))}
        </div>
      </GlassCard>
    </section>
  )
}
