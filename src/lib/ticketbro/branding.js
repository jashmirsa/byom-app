// Platforms an organizer can add to an event. Keys match SOCIAL_ICON_MARKUP in lib/socialIcons.
export const EVENT_SOCIAL_PLATFORMS = [
  { key: 'instagram', label: 'Instagram', placeholder: 'instagram.com/yourevent' },
  { key: 'tiktok', label: 'TikTok', placeholder: 'tiktok.com/@yourevent' },
  { key: 'x', label: 'X', placeholder: 'x.com/yourevent' },
  { key: 'facebook', label: 'Facebook', placeholder: 'facebook.com/yourevent' },
  { key: 'youtube', label: 'YouTube', placeholder: 'youtube.com/@yourevent' },
  { key: 'whatsapp', label: 'WhatsApp', placeholder: 'wa.me/27...' },
  { key: 'website', label: 'Website', placeholder: 'yourevent.com' },
]

export const AGE_RESTRICTION_CHIPS = ['All Ages', '18+', '21+', 'No U18']

export const SOCIAL_PLATFORM_LABEL = Object.fromEntries(EVENT_SOCIAL_PLATFORMS.map((field) => [field.key, field.label]))
