// Circular TikTok-style blue badge. Fixed colours, deliberately not tied to the accent.
export default function VerifiedBadge({ className = 'h-4 w-4', label = 'Verified account' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      role="img"
      aria-label={label}
      className={`inline-block shrink-0 align-middle ${className}`}
    >
      <title>{label}</title>
      <defs>
        <linearGradient id="verified-badge-fill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#20D5EC" />
          <stop offset="1" stopColor="#00B2FF" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="12" fill="url(#verified-badge-fill)" />
      <path
        d="M7.4 12.3l3 3 6.2-6.4"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
