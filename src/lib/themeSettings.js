// Presets write CSS custom properties on <html>; index.css reads them through .glass and the shell.
export const THEME_PRESETS = [
  {
    id: 'obsidian',
    label: 'Obsidian Minimal',
    description: 'Pure monochrome glass.',
    bg: '#060709',
    glassFill: 'rgb(255 255 255 / 0.03)',
    glassEdge: 'rgb(255 255 255 / 0.10)',
    glow: 'transparent',
  },
  {
    id: 'slate',
    label: 'Midnight Slate',
    description: 'Subtle cool slate tint.',
    bg: '#070a10',
    glassFill: 'rgb(148 163 184 / 0.05)',
    glassEdge: 'rgb(148 163 184 / 0.14)',
    glow: 'transparent',
  },
  {
    id: 'graphite',
    label: 'Deep Graphite',
    description: 'Warm charcoal.',
    bg: '#0a0a09',
    glassFill: 'rgb(214 211 209 / 0.04)',
    glassEdge: 'rgb(214 211 209 / 0.12)',
    glow: 'transparent',
  },
  {
    id: 'indigo',
    label: 'Subtle Indigo',
    description: 'Very faint indigo edge glow.',
    bg: '#060709',
    glassFill: 'rgb(255 255 255 / 0.03)',
    glassEdge: 'rgb(129 140 248 / 0.18)',
    glow: 'rgb(99 102 241 / 0.06)',
  },
  {
    id: 'creator-rose',
    label: 'Creator Rose',
    description: 'Refined champagne and rose-gold for influencers.',
    bg: '#06050a',
    glassFill: 'rgb(245 237 230 / 0.04)',
    glassEdge: 'rgb(217 119 141 / 0.16)',
    glow: 'rgb(217 119 141 / 0.05)',
  },
  {
    id: 'creator-violet',
    label: 'Creator Violet',
    description: 'Electric violet accent for content creators.',
    bg: '#050609',
    glassFill: 'rgb(255 255 255 / 0.03)',
    glassEdge: 'rgb(167 139 250 / 0.18)',
    glow: 'rgb(167 139 250 / 0.07)',
  },
]

const BLUR_LEVELS = { subtle: '10px', standard: '24px', heavy: '40px' }
const CRISP_EDGE = 'rgb(255 255 255 / 0.22)'

export const DEFAULT_THEME_SETTINGS = {
  preset: 'obsidian',
  blur: 'standard',
  density: 'comfortable',
  border: 'hairline',
}

export const BLUR_OPTIONS = [
  { value: 'subtle', label: 'Subtle' },
  { value: 'standard', label: 'Standard' },
  { value: 'heavy', label: 'Heavy' },
]
export const DENSITY_OPTIONS = [
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'compact', label: 'Compact' },
]
export const BORDER_OPTIONS = [
  { value: 'hairline', label: 'Hairline' },
  { value: 'crisp', label: 'Crisp' },
]

export function applyThemeSettings(settings) {
  const root = document.documentElement
  const preset = THEME_PRESETS.find((item) => item.id === settings.preset) ?? THEME_PRESETS[0]
  root.style.setProperty('--app-bg', preset.bg)
  root.style.setProperty('--glass-fill', preset.glassFill)
  root.style.setProperty('--glass-edge', settings.border === 'crisp' ? CRISP_EDGE : preset.glassEdge)
  root.style.setProperty('--glass-glow', preset.glow)
  root.style.setProperty('--glass-blur', BLUR_LEVELS[settings.blur] ?? BLUR_LEVELS.standard)
  root.dataset.density = settings.density
}
