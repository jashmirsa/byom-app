import { useId } from 'react'

export default function ProgressRing({ value, label, size = 88, stroke = 8 }) {
  // useId returns colons, which are not safe inside url(#...) references.
  const gradientId = `ring-${useId().replace(/:/g, '')}`
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (value / 100) * circumference

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" style={{ stopColor: 'var(--byom-accent)' }} />
              <stop offset="100%" style={{ stopColor: 'var(--byom-accent)', stopOpacity: 0.35 }} />
            </linearGradient>
          </defs>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgb(255 255 255 / 0.08)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-[stroke-dashoffset] duration-700 ease-out"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-display text-sm font-semibold text-white">
          {value}%
        </span>
      </div>
      {label && <p className="text-center text-xs text-zinc-400">{label}</p>}
    </div>
  )
}
