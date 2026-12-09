import { useEffect, useState } from 'react'
import { ArrowDownToLine, ArrowLeft, Check, Download, Share2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { DEFAULT_APP_RELEASE, getAppRelease, type AppRelease } from '../services/appReleaseService'
import { platform } from '../utils/platform'

type PlatformChoice = 'windows' | 'android' | 'ios'

function detectPlatform(): PlatformChoice {
  if (platform === 'windows-desktop') return 'windows'
  if (platform === 'android-app') return 'android'
  const agent = navigator.userAgent.toLowerCase()
  if (agent.includes('iphone') || agent.includes('ipad') || agent.includes('ipod')
    || (agent.includes('macintosh') && navigator.maxTouchPoints > 1)) return 'ios'
  if (agent.includes('android')) return 'android'
  if (agent.includes('windows')) return 'windows'
  return 'windows'
}

function PlatformIcon({ platform: platformName, className = 'h-5 w-5' }: { platform: PlatformChoice; className?: string }) {
  if (platformName === 'windows') return <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="currentColor"><path d="M2.5 4.2 10.8 3v8.1H2.5zm9.7-1.4 9.3-1.3v9.6h-9.3zM2.5 12.5h8.3v8.1l-8.3-1.2zm9.7 0h9.3v9.6l-9.3-1.3z" /></svg>
  if (platformName === 'android') return <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="currentColor"><path d="M6.1 8.8a5.9 5.9 0 0 1 11.8 0H6.1Zm-.4 1.4h12.6v7a1.8 1.8 0 0 1-1.8 1.8H7.5a1.8 1.8 0 0 1-1.8-1.8v-7Zm-2.8 0h1.7v7.5H4a1.1 1.1 0 0 1-1.1-1.1v-5.3a1.1 1.1 0 0 1 1.1-1.1Zm15.9 0h1.2a1.1 1.1 0 0 1 1.1 1.1v5.3a1.1 1.1 0 0 1-1.1 1.1h-1.2v-7.5ZM8 19.3h2.3v2.1a1.15 1.15 0 0 1-2.3 0v-2.1Zm5.7 0H16v2.1a1.15 1.15 0 0 1-2.3 0v-2.1Z" /><path d="m8 2.3 1.3 2.3m6.7-2.3-1.3 2.3" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>
  return <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="currentColor"><path d="M16.1 1.2c.1 1.4-.5 2.8-1.4 3.8-.9 1-2.3 1.7-3.6 1.6-.2-1.3.5-2.8 1.4-3.8.9-1 2.4-1.7 3.6-1.6ZM20.8 17.3c-.6 1.4-.9 2-1.7 3.2-1.1 1.7-2.6 3.8-4.5 3.8-1.7 0-2.1-1.1-4.4-1.1s-2.8 1.1-4.5 1.1c-1.9 0-3.3-1.9-4.4-3.6C-1.7 16-.9 10.5 1 7.6c1.3-2.1 3.4-3.3 5.4-3.3 2 0 3.3 1.1 5 1.1 1.6 0 2.6-1.1 5-1.1 1.8 0 3.7 1 5 2.7-4.4 2.4-3.7 8.7.4 10.3Z" /></svg>
}

const platforms: { id: PlatformChoice; label: string }[] = [
  { id: 'windows', label: 'Windows' },
  { id: 'android', label: 'Android' },
  { id: 'ios', label: 'iOS (Web App)' },
]
const cardBase = 'relative flex h-full scroll-mt-8 flex-col rounded-3xl border bg-white/[0.035] p-6 shadow-xl shadow-black/10 backdrop-blur-2xl transition sm:p-7'

export default function DownloadApp() {
  const [release, setRelease] = useState<AppRelease>(DEFAULT_APP_RELEASE)
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformChoice>(() => detectPlatform())
  const [recommended] = useState<PlatformChoice>(() => detectPlatform())
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    let active = true
    getAppRelease().then((result) => { if (active) setRelease(result) })
      .catch(() => { if (active) setLoadFailed(true) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const selectPlatform = (choice: PlatformChoice) => {
    setSelectedPlatform(choice)
    window.requestAnimationFrame(() => document.getElementById(`download-card-${choice}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  }

  const card = (choice: PlatformChoice) => {
    const isWindows = choice === 'windows'
    const isAndroid = choice === 'android'
    const isIos = choice === 'ios'
    const highlighted = selectedPlatform === choice
    const url = isWindows ? release.windows_url : isAndroid ? release.android_url : ''
    const size = isWindows ? release.windows_file_size : release.android_file_size
    const title = isWindows ? 'BYOM for Windows' : isAndroid ? 'BYOM for Android & Tablet' : 'BYOM for iOS / iPhone & iPad'
    return <article id={`download-card-${choice}`} key={choice} className={`${cardBase} ${highlighted ? 'border-accent/50 ring-1 ring-accent/30 shadow-accent/10' : 'border-white/10'}`}>
      {recommended === choice && <span className="absolute -top-3 left-6 rounded-full border border-accent/30 bg-[#151319] px-3 py-1 text-[10px] font-medium tracking-wide text-accent">Recommended for this device</span>}
      <div className="flex items-start justify-between gap-4">
        <div><span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.05] text-white"><PlatformIcon platform={choice} className="h-6 w-6" /></span>
          <h2 className="mt-5 font-['Unbounded'] text-base font-semibold leading-7 text-white">{title}</h2>
          <p className="mt-2 text-sm text-zinc-400">{isWindows ? 'Windows desktop app' : isAndroid ? 'Android phone and tablet app' : 'Install the BYOM website on your Home Screen'}</p>
        </div>
        {!isIos && <span className="shrink-0 rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs text-zinc-200">{release.version_tag}</span>}
      </div>

      {isIos ? <div className="mt-6 flex-1 border-t border-white/[0.08] pt-5">
        <p className="text-xs font-medium text-zinc-300">Add BYOM to your Home Screen</p>
        <p className="mt-1 text-xs leading-5 text-zinc-500">There is no native iOS app yet. Save the web app for a full-screen BYOM shortcut.</p>
        <ol className="mt-5 space-y-4">
          <li className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-xs text-accent">1</span><p className="pt-1 text-xs leading-5 text-zinc-300">Open <strong className="font-medium text-white">byom.co.za</strong> in <strong className="font-medium text-white">Safari</strong> on your iPhone or iPad.</p></li>
          <li className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-xs text-accent">2</span><p className="pt-1 text-xs leading-5 text-zinc-300">Tap Safari’s <Share2 className="mx-1 inline h-4 w-4 align-[-3px] text-white" /> <strong className="font-medium text-white">Share</strong> icon at the bottom of the screen.</p></li>
          <li className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-xs text-accent">3</span><p className="pt-1 text-xs leading-5 text-zinc-300">Scroll down and tap <strong className="font-medium text-white">Add to Home Screen</strong>, then tap <strong className="font-medium text-white">Add</strong> to launch BYOM full-screen.</p></li>
        </ol>
        <a href="https://byom.co.za" className="mt-7 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-5 text-sm font-medium text-white transition hover:bg-white/[0.08]">Open byom.co.za</a>
      </div> : <>
        <div className="mt-6 space-y-3 border-t border-white/[0.08] pt-5 text-sm text-zinc-300">
          <p><span className="text-zinc-500">Requirements</span><br />{isWindows ? 'Windows 10/11 64-bit' : 'Android 10+ Phone & Tablet'}</p>
          <p><span className="text-zinc-500">Download size</span><br />{size || 'Size not listed'}</p>
          {isAndroid && <div><p className="text-zinc-500">Install</p><ol className="mt-1 list-inside list-decimal space-y-1 text-xs leading-5 text-zinc-400"><li>Download the APK to your device.</li><li>Open it and allow installs from this source if prompted.</li><li>Tap Install, then open BYOM.</li></ol></div>}
        </div>
        <div className="mt-6 flex-1">
          <p className="text-xs font-medium text-zinc-300">Release notes · {release.version_tag}</p>
          <ul className="mt-2 space-y-2 text-xs leading-5 text-zinc-400">
            {(release.release_notes ?? []).filter(Boolean).map((note, index) => <li key={`${note}-${index}`} className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />{note}</li>)}
            {!release.release_notes?.length && <li>Release notes will be posted here.</li>}
          </ul>
        </div>
        {url ? <a href={url} className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"><ArrowDownToLine className="h-4 w-4" />Download {isWindows ? 'for Windows (.exe)' : 'Android (.apk)'}</a> : <span className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-5 text-sm font-medium text-zinc-500"><Download className="h-4 w-4" />{loading ? 'Loading release…' : 'Coming soon'}</span>}
      </>}
    </article>
  }

  return <main className="min-h-dvh bg-[#09090b] px-4 py-7 text-white sm:px-6 lg:px-10">
    <div className="mx-auto max-w-6xl">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <Link to="/" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.08] hover:text-white"><ArrowLeft className="h-3.5 w-3.5" />Back to Home</Link>
        <Link to="/" aria-label="BYOM home" className="inline-flex items-center"><img src="/assets/01_Insignia_White.png" alt="B.Y.O.M" className="h-11 w-16 object-contain" /></Link>
      </div>
      <PageHeader eyebrow="BYOM apps" title="Get the App" description="Bring your BYOM workspace with you on Windows, Android, or iOS." />
      {loadFailed && <p role="status" className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/[0.05] p-3 text-xs text-amber-100">Release details could not be refreshed. Showing the latest available information.</p>}
      <div role="group" aria-label="Choose a BYOM platform" className="mt-7 flex flex-wrap gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-2 backdrop-blur-xl">
        {platforms.map(({ id, label }) => <button key={id} type="button" aria-pressed={selectedPlatform === id} onClick={() => selectPlatform(id)} className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-xs font-medium transition sm:text-sm ${selectedPlatform === id ? 'border border-white/15 bg-white/[0.1] text-white shadow-lg' : 'border border-transparent text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'}`}><PlatformIcon platform={id} className="h-4 w-4" />{label}</button>)}
      </div>
      <div className="mt-6 grid items-stretch gap-5 md:grid-cols-2 xl:grid-cols-3">{platforms.map(({ id }) => card(id))}</div>
      <p className="mt-8 text-center text-xs text-zinc-500">Downloads are provided by BYOM. Sign in to use your account across devices.</p>
    </div>
  </main>
}
