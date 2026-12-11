import { useLayoutEffect, useRef, useState } from 'react'
import { RIDER_EXPORT_WIDTH } from '../../lib/riderExport'

const COLLAPSED_HEIGHT = 240

// Lays the card out at its export width and scales it to the container, so small screens show the full card.
export default function ScaledPreview({ children, collapsed }) {
  const containerRef = useRef(null)
  const contentRef = useRef(null)
  const [box, setBox] = useState({ scale: 1, height: 0 })

  useLayoutEffect(() => {
    const container = containerRef.current
    const content = contentRef.current
    if (!container || !content) return undefined
    const measure = () => {
      const scale = Math.min(1, container.clientWidth / RIDER_EXPORT_WIDTH)
      setBox({ scale, height: content.offsetHeight * scale })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    observer.observe(content)
    return () => observer.disconnect()
  }, [])

  const overflows = box.height > COLLAPSED_HEIGHT
  const height = collapsed && overflows ? COLLAPSED_HEIGHT : box.height

  return (
    <div className="relative w-full overflow-hidden" style={{ height }}>
      <div ref={containerRef} className="w-full">
        <div
          ref={contentRef}
          className="mx-auto"
          style={{ width: RIDER_EXPORT_WIDTH, transform: `scale(${box.scale})`, transformOrigin: 'top left' }}
        >
          {children}
        </div>
      </div>
      {collapsed && overflows && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20"
          style={{ background: 'linear-gradient(to top, rgba(9,9,11,0.95), rgba(9,9,11,0))' }}
        />
      )}
    </div>
  )
}
