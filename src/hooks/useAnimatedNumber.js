import { useEffect, useRef, useState } from 'react'

const easeOutCubic = (t) => 1 - (1 - t) ** 3

// Rolls from the last displayed value to `target`. Starts at 0 so the first render counts up.
export default function useAnimatedNumber(target, duration = 800) {
  const [display, setDisplay] = useState(0)
  const displayRef = useRef(0)

  useEffect(() => {
    const from = displayRef.current
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (from === target || reduceMotion) {
      displayRef.current = target
      setDisplay(target)
      return undefined
    }

    let frame = 0
    const start = performance.now()
    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1)
      const value = from + (target - from) * easeOutCubic(progress)
      displayRef.current = value
      setDisplay(value)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, duration])

  return display
}
