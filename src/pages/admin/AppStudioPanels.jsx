import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import ImageDropzone from '../../components/ImageDropzone'
import IntroPlayer from '../../components/IntroPlayer'
import { useAppConfig } from '../../context/AppConfigContext'
import { ACCENT_PRESETS, DEFAULT_ACCENT, DEFAULT_LOGO_SCALE, DEFAULT_SITE_NAME, DEFAULT_SITE_TAGLINE, FEATURE_TOGGLES, LOGO_SCALE_MAX, LOGO_SCALE_MIN, SPLASH_FILE_TYPES, SPLASH_MAX_DURATION_MAX, SPLASH_MAX_DURATION_MIN, formatDocumentTitle, isHexColor, normalizeAccent, normalizeSplashDuration } from '../../lib/appConfig'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../../lib/classes'

const LOGO_OPTIONS = { maxDimension: 512, outputType: 'image/png' }

const SPLASH_ACCEPT = Object.keys(SPLASH_FILE_TYPES).join(',')
const SPLASH_FIT_OPTIONS = [
  { value: 'contain', label: 'Fit whole frame' },
  { value: 'cover', label: 'Fill screen' },
]

function toSplashDraft({ enabled, fit, maxDurationSec, skipEnabled }) {
  return { enabled, fit, maxDurationSec, skipEnabled }
}

function SwitchRow({ label, hint, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm text-zinc-200">{label}</p>
        <p className="text-xs text-zinc-500">{hint}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-[var(--byom-accent)]' : 'bg-white/15'}`}
      >
        <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${checked ? 'translate-x-5' : ''}`} />
      </button>
    </div>
  )
}

export function SplashPanel() {
  const { splash, saveSplashMedia, resetSplashMedia, saveSplashSettings } = useAppConfig()
  const { mediaUrl, mediaType, enabled, fit, maxDurationSec, skipEnabled } = splash
  const [draft, setDraft] = useState(() => toSplashDraft(splash))
  const [busy, setBusy] = useState(false)
  const [previewing, setPreviewing] = useState(false)

  useEffect(() => setDraft(toSplashDraft({ enabled, fit, maxDurationSec, skipEnabled })), [enabled, fit, maxDurationSec, skipEnabled])

  const patchDraft = (patch) => setDraft((current) => ({ ...current, ...patch }))
  const dirty = draft.enabled !== enabled || draft.fit !== fit || draft.maxDurationSec !== maxDurationSec || draft.skipEnabled !== skipEnabled
  const fitClass = draft.fit === 'cover' ? 'object-cover' : 'object-contain'

  const handleFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    await saveSplashMedia(file)
    setBusy(false)
  }

  const handleReset = async () => {
    if (!window.confirm('Remove the startup intro? The app will load immediately for all users.')) return
    setBusy(true)
    await resetSplashMedia()
    setBusy(false)
  }

  const handleSave = async () => {
    setBusy(true)
    await saveSplashSettings({
      splashEnabled: draft.enabled,
      splashFit: draft.fit,
      splashMaxDurationSec: normalizeSplashDuration(draft.maxDurationSec),
      splashSkipEnabled: draft.skipEnabled,
    })
    setBusy(false)
  }

  const preview =
    previewing && mediaUrl && typeof document !== 'undefined'
      ? createPortal(
          <div className="fixed inset-0 z-[110]">
            <IntroPlayer
              src={mediaUrl}
              mediaType={mediaType}
              fit={draft.fit}
              maxDurationSec={normalizeSplashDuration(draft.maxDurationSec)}
              skipEnabled={draft.skipEnabled}
              onComplete={() => setPreviewing(false)}
            />
            <button
              type="button"
              onClick={() => setPreviewing(false)}
              className="absolute top-4 right-4 rounded-full border border-white/20 bg-black/40 px-3 py-1.5 text-[11px] font-medium text-white/80 hover:bg-black/60"
            >
              Close preview
            </button>
          </div>,
          document.body,
        )
      : null

  return (
    <section className="glass flex flex-col gap-6 rounded-2xl p-6">
      <div>
        <h2 className="text-sm font-semibold text-white">Animated Site Intro / Splash Screen</h2>
        <p className="mt-1 text-xs text-zinc-500">Plays once per browser session at startup, then fades into the app for every user.</p>
      </div>

      <div className="flex h-36 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#050508]">
        {mediaUrl ? (
          mediaType === 'video' ? (
            <video src={mediaUrl} muted playsInline preload="metadata" className={`h-full w-full ${fitClass}`} />
          ) : (
            <img src={mediaUrl} alt="" aria-hidden="true" className={`h-full w-full ${fitClass}`} />
          )
        ) : (
          <p className="text-xs text-zinc-500">No intro uploaded</p>
        )}
      </div>
      <p className="-mt-3 text-xs text-zinc-500">
        {mediaUrl
          ? mediaType === 'video'
            ? 'Custom video intro'
            : 'Custom animated image intro'
          : 'No intro uploaded. The app loads immediately.'}
      </p>

      <div className="flex flex-wrap justify-end gap-2">
        <label className={`${BUTTON_PRIMARY} cursor-pointer ${busy ? 'pointer-events-none opacity-50' : ''}`}>
          Upload intro
          <input type="file" accept={SPLASH_ACCEPT} onChange={handleFile} disabled={busy} className="sr-only" />
        </label>
        <button type="button" onClick={() => setPreviewing(true)} disabled={!mediaUrl || busy} className={BUTTON_GHOST}>
          Preview Full Intro
        </button>
        <button type="button" onClick={handleReset} disabled={!mediaUrl || busy} className={BUTTON_GHOST}>
          Remove Intro
        </button>
      </div>
      <p className="-mt-3 text-xs text-zinc-500">MP4 or WebM video, or animated GIF / WebP. Up to 25 MB. Uploads apply immediately.</p>
      <p className="-mt-3 text-xs text-zinc-500">
        For instant startup, use a web-optimised MP4 at 720p or 1080p, under 5 MB, 3 to 5 seconds long.
      </p>

      <div className="flex flex-col gap-4 border-t border-white/10 pt-5">
        <SwitchRow
          label="Show intro on startup"
          hint="When off, the app loads without an intro."
          checked={draft.enabled}
          onChange={(value) => patchDraft({ enabled: value })}
        />
        <SwitchRow
          label="Allow skipping"
          hint="Shows a Skip Intro button after 1.5 seconds."
          checked={draft.skipEnabled}
          onChange={(value) => patchDraft({ skipEnabled: value })}
        />
        <div className="flex flex-col gap-2">
          <span className="text-sm text-zinc-200">Frame fit</span>
          <div className="flex flex-wrap gap-2">
            {SPLASH_FIT_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={draft.fit === option.value}
                onClick={() => patchDraft({ fit: option.value })}
                className={`rounded-full px-3 py-1.5 text-xs transition ${
                  draft.fit === option.value ? 'bg-[var(--byom-accent)] text-black' : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm text-zinc-200">Image / GIF duration (seconds)</span>
          <input
            type="number"
            min={SPLASH_MAX_DURATION_MIN}
            max={SPLASH_MAX_DURATION_MAX}
            value={draft.maxDurationSec}
            onChange={(event) => patchDraft({ maxDurationSec: Number(event.target.value) })}
            className={FIELD_INPUT}
          />
          <span className="text-xs text-zinc-500">Videos play to their end. This duration applies to GIF, WebP and videos of unknown length.</span>
        </label>
      </div>

      <div className="flex justify-end">
        <button type="button" onClick={handleSave} disabled={!dirty || busy} className={BUTTON_PRIMARY}>
          Save Intro
        </button>
      </div>
      {preview}
    </section>
  )
}

export function BrandingPanel() {
  const {
    logoUrl,
    logoSrc,
    logoScale,
    siteName,
    siteTagline,
    accentColor,
    saveLogo,
    resetLogo,
    saveAccent,
    saveLogoScale,
    saveSiteIdentity,
    hideTopGlassBar,
    saveHideTopGlassBar,
  } = useAppConfig()
  const [hexDraft, setHexDraft] = useState(accentColor)
  const [hexError, setHexError] = useState('')
  const [scaleDraft, setScaleDraft] = useState(logoScale)
  const [nameDraft, setNameDraft] = useState(siteName)
  const [taglineDraft, setTaglineDraft] = useState(siteTagline)

  useEffect(() => setHexDraft(accentColor), [accentColor])
  useEffect(() => setScaleDraft(logoScale), [logoScale])
  useEffect(() => setNameDraft(siteName), [siteName])
  useEffect(() => setTaglineDraft(siteTagline), [siteTagline])

  const identityDirty = nameDraft.trim() !== siteName || taglineDraft.trim() !== siteTagline

  const applyAccent = (value) => {
    setHexDraft(value)
    setHexError('')
  }

  const handleSaveAccent = () => {
    if (!isHexColor(hexDraft)) {
      setHexError('Enter a hex colour such as #67e8f9.')
      return
    }
    saveAccent(normalizeAccent(hexDraft))
  }

  const handleLogoChange = (value) => {
    if (value) {
      saveLogo(value)
    } else {
      resetLogo()
    }
  }

  return (
    <section className="glass flex flex-col gap-6 rounded-2xl p-6">
      <div>
        <h2 className="text-sm font-semibold text-white">Brand &amp; accent</h2>
        <p className="mt-1 text-xs text-zinc-500">Applies to the sidebar, login screen, browser icon and highlights for every user.</p>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex h-36 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/5 p-4">
          <img
            src={logoSrc}
            alt=""
            aria-hidden="true"
            style={{ height: (56 * scaleDraft) / 100 }}
            className="max-h-full max-w-full object-contain transition-[height] duration-150"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="logo-scale" className="w-20 text-xs text-zinc-400">
            Logo size
          </label>
          <input
            id="logo-scale"
            type="range"
            min={LOGO_SCALE_MIN}
            max={LOGO_SCALE_MAX}
            step={5}
            value={scaleDraft}
            onChange={(event) => setScaleDraft(Number(event.target.value))}
            className="min-w-0 flex-1 accent-[var(--byom-accent)]"
          />
          <span className="w-12 text-right font-mono text-xs text-zinc-300">{scaleDraft}%</span>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => setScaleDraft(DEFAULT_LOGO_SCALE)} disabled={scaleDraft === DEFAULT_LOGO_SCALE} className={BUTTON_GHOST}>
            Reset size
          </button>
          <button type="button" onClick={() => saveLogoScale(scaleDraft)} disabled={scaleDraft === logoScale} className={BUTTON_PRIMARY}>
            Save logo size
          </button>
        </div>
      </div>

      <SwitchRow
        label="Hide Top Frosted Glass Bar (All Pages)"
        hint="Removes the top bar on every page. Navigation stays in the sidebar and the mobile header."
        checked={hideTopGlassBar}
        onChange={saveHideTopGlassBar}
      />

      <ImageDropzone
        label="App logo"
        hint="PNG with transparency works best. Shown on login, sidebar and mobile header."
        value={logoUrl}
        onChange={handleLogoChange}
        options={LOGO_OPTIONS}
        previewClassName="h-16 w-auto max-w-full rounded-xl bg-white/5 object-contain p-2"
      />
      {!logoUrl && <p className="-mt-3 text-xs text-zinc-500">Using the default B.Y.O.M logo.</p>}

      <div className="flex flex-col gap-3 border-t border-white/10 pt-5">
        <p className="text-xs tracking-wide text-zinc-400 uppercase">Site name &amp; tagline</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs text-zinc-400">Site name</span>
            <input
              type="text"
              value={nameDraft}
              maxLength={40}
              placeholder={DEFAULT_SITE_NAME}
              onChange={(event) => setNameDraft(event.target.value)}
              className={FIELD_INPUT}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs text-zinc-400">Site tagline / browser title suffix</span>
            <input
              type="text"
              value={taglineDraft}
              maxLength={60}
              placeholder={DEFAULT_SITE_TAGLINE}
              onChange={(event) => setTaglineDraft(event.target.value)}
              className={FIELD_INPUT}
            />
          </label>
        </div>
        <p className="text-xs text-zinc-500">
          Browser title: <span className="text-zinc-300">{formatDocumentTitle(nameDraft.trim() || DEFAULT_SITE_NAME, taglineDraft.trim())}</span>
        </p>
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!identityDirty}
            onClick={() => saveSiteIdentity({ siteName: nameDraft, siteTagline: taglineDraft })}
            className={BUTTON_PRIMARY}
          >
            Save site details
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-white/10 pt-5">
        <p className="text-xs tracking-wide text-zinc-400 uppercase">Accent colour</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Accent presets">
          {ACCENT_PRESETS.map((preset) => {
            const selected = normalizeAccent(hexDraft) === preset.value
            return (
              <button
                key={preset.value}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={preset.label}
                title={preset.label}
                onClick={() => applyAccent(preset.value)}
                className={`h-8 w-8 rounded-full border-2 transition ${selected ? 'border-white scale-110' : 'border-white/20 hover:scale-105'}`}
                style={{ backgroundColor: preset.value }}
              />
            )
          })}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="color"
            aria-label="Custom accent colour"
            value={normalizeAccent(hexDraft)}
            onChange={(event) => applyAccent(event.target.value)}
            className="h-10 w-14 cursor-pointer rounded-lg border border-white/20 bg-transparent"
          />
          <input
            type="text"
            aria-label="Accent hex value"
            value={hexDraft}
            onChange={(event) => applyAccent(event.target.value)}
            className={`${FIELD_INPUT} max-w-[10rem] font-mono`}
            spellCheck={false}
          />
          <span className="h-6 w-16 rounded-full" style={{ backgroundColor: normalizeAccent(hexDraft) }} aria-hidden="true" />
        </div>
        {hexError && <p className="text-xs text-rose-300">{hexError}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => applyAccent(DEFAULT_ACCENT)} className={BUTTON_GHOST}>
            Reset to default
          </button>
          <button type="button" onClick={handleSaveAccent} disabled={normalizeAccent(hexDraft) === accentColor} className={BUTTON_PRIMARY}>
            Save accent
          </button>
        </div>
      </div>

      <FaviconField />
    </section>
  )
}

const FAVICON_ACCEPT = '.png,.svg,.webp,.ico,image/png,image/svg+xml,image/webp,image/x-icon,image/vnd.microsoft.icon'

// Browser tab icon. Falls back to the logo when no dedicated icon is uploaded.
function FaviconField() {
  const { faviconUrl, logoSrc, siteName, siteTagline, saveFavicon, resetFavicon } = useAppConfig()
  const [busy, setBusy] = useState(false)
  const iconSrc = faviconUrl || logoSrc
  const tabTitle = formatDocumentTitle(siteName, siteTagline)

  const handleFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    await saveFavicon(file)
    setBusy(false)
  }

  const handleReset = async () => {
    setBusy(true)
    await resetFavicon()
    setBusy(false)
  }

  return (
    <div className="flex flex-col gap-3 border-t border-white/10 pt-5">
      <div>
        <p className="text-xs tracking-wide text-zinc-400 uppercase">Browser tab icon</p>
        <p className="mt-1 text-xs text-zinc-500">PNG, SVG, WebP or ICO, 512 KB or smaller. Square artwork works best.</p>
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-white/10 bg-white/5 p-4">
        <div className="flex items-center gap-2 rounded-t-lg border border-white/10 bg-white/10 px-3 py-2">
          <img src={iconSrc} alt="" aria-hidden="true" className="h-4 w-4 object-contain" />
          <span className="max-w-[220px] truncate text-xs text-zinc-200">{tabTitle}</span>
        </div>
        <div className="flex items-end gap-3">
          <img src={iconSrc} alt="32 by 32 tab icon preview" className="h-8 w-8 object-contain" />
          <img src={iconSrc} alt="64 by 64 tab icon preview" className="h-16 w-16 object-contain" />
        </div>
        <p className="text-xs text-zinc-500">{faviconUrl ? 'Custom tab icon' : 'Using the logo as the tab icon'}</p>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <label className={`${BUTTON_GHOST} cursor-pointer ${busy ? 'pointer-events-none opacity-50' : ''}`}>
          Upload tab icon
          <input type="file" accept={FAVICON_ACCEPT} onChange={handleFile} disabled={busy} className="sr-only" />
        </label>
        <button type="button" onClick={handleReset} disabled={!faviconUrl || busy} className={BUTTON_GHOST}>
          Reset tab icon
        </button>
      </div>
    </div>
  )
}

export function ModulePanel() {
  const { features, setFeatureEnabled } = useAppConfig()

  return (
    <section className="glass flex flex-col gap-4 rounded-2xl p-6">
      <div>
        <h2 className="text-sm font-semibold text-white">Module switches</h2>
        <p className="mt-1 text-xs text-zinc-500">
          Switched-off modules disappear from the sidebar and show &quot;Feature temporarily disabled by Admin&quot; if opened by URL.
        </p>
      </div>
      <ul className="flex flex-col divide-y divide-white/10">
        {FEATURE_TOGGLES.map((toggle) => {
          const on = features[toggle.key] !== false
          return (
            <li key={toggle.key} className="flex items-center justify-between gap-4 py-2.5">
              <p className={`text-sm ${on ? 'text-white' : 'text-zinc-500'}`}>{toggle.label}</p>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                onClick={() => setFeatureEnabled(toggle.key, !on)}
                className={`relative h-6 w-11 shrink-0 rounded-full border border-white/20 transition ${on ? 'bg-white' : 'bg-white/10'}`}
              >
                <span
                  className={`absolute top-1 h-4 w-4 rounded-full transition-transform ${on ? 'translate-x-5 bg-zinc-950' : 'translate-x-0.5 bg-zinc-400'}`}
                  aria-hidden="true"
                />
                <span className="sr-only">{toggle.label}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
