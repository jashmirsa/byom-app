import { useEffect, useRef, useState } from 'react'

/**
 * Hook for animating number count-ups.
 * Uses requestAnimationFrame for smooth 60fps animation.
 * @param {number} end - Target number to count up to
 * @param {number} duration - Animation duration in milliseconds
 * @param {boolean} start - Whether to start the animation
 * @returns {number} Current animated value
 */
export function useCountUp(end, duration = 1000, start = true) {
  const [value, setValue] = useState(0)
  const startValueRef = useRef(0)
  const startTimeRef = useRef(null)
  const rafRef = useRef(null)

  useEffect(() => {
    if (!start) {
      setValue(end)
      return
    }

    startValueRef.current = value
    startTimeRef.current = Date.now()

    const animate = () => {
      const now = Date.now()
      const elapsed = now - startTimeRef.current
      const progress = Math.min(elapsed / duration, 1)

      // Easing function: ease-out cubic
      const easeProgress = 1 - Math.pow(1 - progress, 3)
      const current = Math.round(startValueRef.current + (end - startValueRef.current) * easeProgress)

      setValue(current)

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animate)
      }
    }

    rafRef.current = requestAnimationFrame(animate)

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [end, duration, start])

  return value
}

export default useCountUp
