import { useCallback, useEffect, useState } from 'react'
import IntroPlayer from './IntroPlayer'
import { readCachedSplash } from '../lib/appConfig'

const PLAYED_KEY = 'byom_intro_played'
const FADE_MS = 250
// Past this, the intro is dismissed so a slow connection never holds the app behind it.
const START_TIMEOUT_MS = 1800

function hasPlayedThisSession() {
  try {
    return window.sessionStorage.getItem(PLAYED_KEY) === '1'
  } catch {
    return false
  }
}

function markPlayedThisSession() {
  try {
    window.sessionStorage.setItem(PLAYED_KEY, '1')
  } catch {
    // Storage unavailable: the intro may replay on reload, which is harmless.
  }
}

// Boot intro. Reads the cached splash synchronously, so it starts on the first render without waiting for Supabase.
export default function SplashIntro() {
  const [intro] = useState(() => (hasPlayedThisSession() ? null : readCachedSplash()))
  const [fading, setFading] = useState(false)
  const [hidden, setHidden] = useState(false)

  // Preloads the media so the browser starts fetching before the player mounts.
  useEffect(() => {
    if (!intro) return undefined
    const link = document.createElement('link')
    link.rel = 'preload'
    link.as = intro.splashMediaType === 'video' ? 'video' : 'image'
    link.href = intro.splashMediaUrl
    document.head.appendChild(link)
    return () => link.remove()
  }, [intro])

  const handleComplete = useCallback(() => {
    markPlayedThisSession()
    setFading(true)
  }, [])

  useEffect(() => {
    if (!fading) return undefined
    const timer = setTimeout(() => setHidden(true), FADE_MS)
    return () => clearTimeout(timer)
  }, [fading])

  if (!intro || hidden) return null

  return (
    <div
      className={`fixed inset-0 z-[110] bg-[#050508] transition-opacity duration-[250ms] ease-out ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <IntroPlayer
        src={intro.splashMediaUrl}
        mediaType={intro.splashMediaType}
        fit={intro.splashFit}
        maxDurationSec={intro.splashMaxDurationSec}
        skipEnabled={intro.splashSkipEnabled}
        startTimeoutMs={START_TIMEOUT_MS}
        dismissOnStall
        onComplete={handleComplete}
      />
    </div>
  )
}
