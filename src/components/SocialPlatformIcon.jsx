import { SOCIAL_ICON_MARKUP } from '../lib/socialIcons'

// Clean white monochrome platform glyph. Colour comes from the className (defaults to white).
export default function SocialPlatformIcon({ platform, className = 'h-4 w-4 text-white' }) {
  const markup = SOCIAL_ICON_MARKUP[platform]
  if (!markup) return null
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  )
}
