import { useEffect, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { getAppRelease, type AppRelease } from '../services/appReleaseService'

const LAST_SEEN_VERSION_KEY = 'byom_last_seen_version'

function parseVersion(version: string) {
  const match = version.trim().replace(/^v/i, '').match(/^(\d+(?:\.\d+)*)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/)
  if (!match) return null
  return {
    numbers: match[1].split('.').map(Number),
    prerelease: match[2]?.split('.') ?? [],
  }
}

function isNewerVersion(current: string, previous: string) {
  const next = parseVersion(current)
  const old = parseVersion(previous)
  if (!next || !old) return false
  const length = Math.max(next.numbers.length, old.numbers.length)
  for (let index = 0; index < length; index += 1) {
    const difference = (next.numbers[index] ?? 0) - (old.numbers[index] ?? 0)
    if (difference !== 0) return difference > 0
  }
  if (next.prerelease.length === 0 || old.prerelease.length === 0) {
    return next.prerelease.length === 0 && old.prerelease.length > 0
  }
  const prereleaseLength = Math.max(next.prerelease.length, old.prerelease.length)
  for (let index = 0; index < prereleaseLength; index += 1) {
    const nextPart = next.prerelease[index]
    const oldPart = old.prerelease[index]
    if (nextPart === undefined) return false
    if (oldPart === undefined) return true
    if (nextPart === oldPart) continue
    const nextNumeric = /^\d+$/.test(nextPart)
    const oldNumeric = /^\d+$/.test(oldPart)
    if (nextNumeric && oldNumeric) return Number(nextPart) > Number(oldPart)
    if (nextNumeric !== oldNumeric) return !nextNumeric
    return nextPart.localeCompare(oldPart) > 0
  }
  return false
}

export default function AppUpdateToast() {
  const [update, setUpdate] = useState<AppRelease | null>(null)

  useEffect(() => {
    let active = true
    let checking = false

    const checkForRelease = async () => {
      if (checking) return
      checking = true
      try {
        const latest = await getAppRelease()
        if (!active || !latest.version_tag) return
        const lastSeen = window.localStorage.getItem(LAST_SEEN_VERSION_KEY)
        if (!lastSeen) {
          window.localStorage.setItem(LAST_SEEN_VERSION_KEY, latest.version_tag)
          return
        }
        if (isNewerVersion(latest.version_tag, lastSeen)) setUpdate(latest)
      } catch {
        // A release lookup should never interrupt the main app.
      } finally {
        checking = false
      }
    }

    void checkForRelease()
    const interval = window.setInterval(checkForRelease, 5 * 60 * 1000)
    window.addEventListener('focus', checkForRelease)
    return () => {
      active = false
      window.clearInterval(interval)
      window.removeEventListener('focus', checkForRelease)
    }
  }, [])

  if (!update) return null

  const notes = (update.release_notes ?? []).filter((note) => typeof note === 'string' && note.trim()).slice(0, 6)
  const dismiss = () => {
    try { window.localStorage.setItem(LAST_SEEN_VERSION_KEY, update.version_tag) } catch { /* Keep the notice dismissible if storage is unavailable. */ }
    setUpdate(null)
  }

  return <aside role="status" aria-live="polite" className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-[100] w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-3xl border border-white/15 bg-[#111114]/90 p-5 text-white shadow-2xl shadow-black/50 backdrop-blur-2xl sm:bottom-6 sm:right-6 sm:p-6">
    <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-14 h-36 w-36 rounded-full bg-accent/10 blur-3xl" />
    <div className="relative">
      <div className="flex items-center gap-2 text-accent"><Sparkles className="h-4 w-4" /><span className="text-[10px] font-medium uppercase tracking-[0.2em]">System Update</span></div>
      <h2 className="mt-3 font-['Unbounded'] text-base font-semibold leading-6">BYOM Updated <span className="text-zinc-400">• {update.version_tag}</span></h2>
      {notes.length > 0 && <ul className="mt-4 max-h-40 space-y-2 overflow-y-auto text-xs leading-5 text-zinc-300">{notes.map((note, index) => <li key={`${index}-${note}`} className="flex gap-2"><span aria-hidden="true" className="mt-2 h-1 w-1 shrink-0 rounded-full bg-accent" />{note}</li>)}</ul>}
      <button type="button" onClick={dismiss} className="mt-5 inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-white/10 bg-white/[0.08] px-4 text-xs font-medium text-white transition hover:bg-white/[0.14]">Got it</button>
    </div>
  </aside>
}
