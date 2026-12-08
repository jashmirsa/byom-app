import { useState } from 'react'
import { Check } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import SaveChangesButton from '../../components/SaveChangesButton'
import Segmented from '../../components/Segmented'
import { useAccount } from '../../context/AccountContext'
import { useSaveAction } from '../../hooks/useSaveAction'
import { BUTTON_GHOST } from '../../lib/classes'
import {
  BLUR_OPTIONS,
  BORDER_OPTIONS,
  DENSITY_OPTIONS,
  DEFAULT_THEME_SETTINGS,
  THEME_PRESETS,
  applyThemeSettings,
} from '../../lib/themeSettings'

function PresetSwatch({ preset, active, onSelect }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => onSelect(preset.id)}
      className={`flex flex-col gap-3 rounded-2xl border p-4 text-left transition ${
        active ? 'border-white/40 bg-white/[0.06]' : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.04]'
      }`}
      style={active ? { boxShadow: `0 0 24px -6px ${preset.glow === 'transparent' ? 'rgb(255 255 255 / 0.12)' : preset.glow}` } : undefined}
    >
      <div
        className="relative h-24 w-full overflow-hidden rounded-xl border"
        style={{ backgroundColor: preset.bg, borderColor: preset.glassEdge }}
      >
        <div
          className="absolute inset-3 rounded-lg border"
          style={{ backgroundColor: preset.glassFill, borderColor: preset.glassEdge }}
        />
      </div>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-white">{preset.label}</p>
          <p className="mt-0.5 text-xs text-zinc-400">{preset.description}</p>
        </div>
        {active && <Check className="h-4 w-4 shrink-0 text-white" strokeWidth={2} aria-label="Active" />}
      </div>
    </button>
  )
}

export default function AppSettings() {
  const { themeSettings, updateThemeSettings, saveAccount } = useAccount()
  // Edits preview live across the app but are only stored when Save Changes is pressed.
  const [draft, setDraft] = useState(themeSettings)
  const isDirty = JSON.stringify(draft) !== JSON.stringify(themeSettings)

  const changeDraft = (patch) => {
    const next = { ...draft, ...patch }
    setDraft(next)
    applyThemeSettings(next)
  }

  const discard = () => {
    setDraft(themeSettings)
    applyThemeSettings(themeSettings)
  }

  const save = async () => {
    updateThemeSettings(draft)
    return saveAccount()
  }

  const appSave = useSaveAction(save, isDirty)
  const saveButton = <SaveChangesButton status={appSave.status} dirty={isDirty} onClick={appSave.run} />

  const isDefault = JSON.stringify(draft) === JSON.stringify(DEFAULT_THEME_SETTINGS)

  return (
    <>
      <PageHeader
        eyebrow="Account & Settings"
        title="App Customisation"
        description="Changes preview across the app straight away. Click Save Changes to keep them."
        actions={
          <>
            <button type="button" onClick={discard} disabled={!isDirty} className={BUTTON_GHOST}>
              Discard changes
            </button>
            {saveButton}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[3fr_2fr]">
        <section className="glass flex flex-col gap-5 rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-white">Live Theme Presets</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {THEME_PRESETS.map((preset) => (
              <PresetSwatch
                key={preset.id}
                preset={preset}
                active={draft.preset === preset.id}
                onSelect={(id) => changeDraft({ preset: id })}
              />
            ))}
          </div>
        </section>

        <section className="glass flex flex-col gap-6 self-start rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-white">Workspace Controls</h2>

          <div className="flex flex-col gap-2">
            <p className="text-xs tracking-wide text-zinc-400 uppercase">Glass blur intensity</p>
            <Segmented
              label="Glass blur intensity"
              options={BLUR_OPTIONS}
              value={draft.blur}
              onChange={(blur) => changeDraft({ blur })}
            />
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-xs tracking-wide text-zinc-400 uppercase">Layout density</p>
            <Segmented
              label="Layout density"
              options={DENSITY_OPTIONS}
              value={draft.density}
              onChange={(density) => changeDraft({ density })}
            />
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-xs tracking-wide text-zinc-400 uppercase">Card border contrast</p>
            <Segmented
              label="Card border contrast"
              options={BORDER_OPTIONS}
              value={draft.border}
              onChange={(border) => changeDraft({ border })}
            />
          </div>

          <button
            type="button"
            onClick={() => changeDraft({ ...DEFAULT_THEME_SETTINGS })}
            disabled={isDefault}
            className={`${BUTTON_GHOST} self-start`}
          >
            Reset to Default Dark Minimal
          </button>
        </section>
      </div>

      <div className="mt-6 flex justify-end">{saveButton}</div>
    </>
  )
}
