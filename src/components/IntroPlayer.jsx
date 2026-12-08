import { useCallback, useEffect, useRef, useState } from 'react'

const LOAD_GUARD_MS = 12000
const SKIP_DELAY_MS = 1500
const VIDEO_END_GRACE_MS = 2000
// Promotes the video to its own compositor layer so playback does not repaint on the main thread.
const VIDEO_STYLE = { transform: 'translateZ(0)', willChange: 'transform, opacity' }

// Plays one intro. onComplete fires once: on end, on error, on the fallback timer, or on skip.
export default function IntroPlayer({
  src,
  mediaType,
  fit,
  maxDurationSec,
  skipEnabled,
  onComplete,
  startTimeoutMs = LOAD_GUARD_MS,
  dismissOnStall = false,
}) {
  const [finished, setFinished] = useState(false)
  const [canSkip, setCanSkip] = useState(false)
  const doneRef = useRef(false)
  const timerRef = useRef(null)
  const onCompleteRef = useRef(onComplete)

  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  const finish = useCallback(() => {
    if (doneRef.current) return
    doneRef.current = true
    clearTimeout(timerRef.current)
    setFinished(true)
    onCompleteRef.current()
  }, [])

  const schedule = useCallback(
    (ms) => {
      clearTimeout(timerRef.current)
      timerRef.current = setTimeout(finish, ms)
    },
    [finish],
  )

  // Covers media that never starts or loads, so the intro cannot hang the app.
  useEffect(() => {
    schedule(startTimeoutMs)
    return () => clearTimeout(timerRef.current)
  }, [src, schedule, startTimeoutMs])

  useEffect(() => {
    if (!skipEnabled) return undefined
    const timer = setTimeout(() => setCanSkip(true), SKIP_DELAY_MS)
    return () => clearTimeout(timer)
  }, [skipEnabled])

  const fitClass = fit === 'cover' ? 'object-cover' : 'object-contain'

  // Video plays to its own end. The fallback only fires if `ended` is missed, after the full duration plus a grace period.
  const handleVideoPlaying = (event) => {
    const { duration, currentTime } = event.currentTarget
    if (Number.isFinite(duration) && duration > 0) {
      schedule((duration - currentTime) * 1000 + VIDEO_END_GRACE_MS)
    } else {
      schedule(maxDurationSec * 1000)
    }
  }

  return (
    <div className="absolute inset-0 bg-[#050508]">
      {mediaType === 'video' ? (
        <video
          key={src}
          src={src}
          autoPlay
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          disableRemotePlayback
          style={VIDEO_STYLE}
          onCanPlay={(event) => event.currentTarget.play().catch(finish)}
          onPlaying={handleVideoPlaying}
          onStalled={dismissOnStall ? finish : undefined}
          onEnded={finish}
          onError={finish}
          className={`h-full w-full ${fitClass}`}
        />
      ) : (
        <img
          key={src}
          src={src}
          alt=""
          aria-hidden="true"
          onLoad={() => schedule(maxDurationSec * 1000)}
          onError={finish}
          className={`h-full w-full ${fitClass}`}
        />
      )}
      {skipEnabled && canSkip && !finished && (
        <button
          type="button"
          onClick={finish}
          className="absolute right-6 bottom-6 rounded-full border border-white/20 bg-black/40 px-3 py-1.5 text-[11px] font-medium tracking-wide text-white/80 transition hover:bg-black/60"
        >
          Skip Intro
        </button>
      )}
    </div>
  )
}
