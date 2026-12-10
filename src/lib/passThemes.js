// Visual finishes for the Guestlist pass. Only gradients and solid colours are used: the export renderer (html2canvas)
// ignores box-shadow, filter and mix-blend, so glows and sheens are drawn as gradient layers instead.

export const PASS_THEMES = [
  {
    id: 'gold',
    label: 'Gold',
    body: 'linear-gradient(125deg, #5c4315 0%, #b8862f 18%, #f7e3a1 34%, #c9973d 50%, #fff3c4 62%, #a87a2a 78%, #6b4a14 100%)',
    sheen: 'linear-gradient(115deg, rgba(255,255,255,0) 30%, rgba(255,250,225,0.6) 46%, rgba(255,255,255,0) 62%)',
    prism: null,
    glow: 'rgba(255,214,120,0.45)',
    scanline: 'rgba(40,25,0,0.07)',
    ink: '#0b0a08',
    muted: 'rgba(11,10,8,0.68)',
    rule: 'rgba(11,10,8,0.35)',
    badge: { background: '#0b0a08', color: '#f6d77a', border: '1px solid #f6d77a' },
    perforation: 'rgba(246,215,122,0.9)',
    stub: 'linear-gradient(160deg, #241a08 0%, #17110a 60%, #0d0a05 100%)',
    stubInk: '#f6e2a4',
    stubMuted: 'rgba(246,226,164,0.65)',
    qrFrame: 'rgba(246,215,122,0.8)',
    swatch: 'linear-gradient(120deg, #5c4315, #f7e3a1, #a87a2a)',
  },
  {
    id: 'silver',
    label: 'Silver',
    body: 'linear-gradient(120deg, #5d6670 0%, #c5ccd5 16%, #f8fafc 32%, #8e97a3 50%, #e6ebf1 66%, #6b7480 82%, #aeb6c0 100%)',
    sheen: 'linear-gradient(100deg, rgba(255,255,255,0) 35%, rgba(255,255,255,0.7) 48%, rgba(255,255,255,0) 60%)',
    prism: null,
    glow: 'rgba(226,234,246,0.5)',
    scanline: 'rgba(20,30,45,0.08)',
    ink: '#0d1014',
    muted: 'rgba(13,16,20,0.66)',
    rule: 'rgba(13,16,20,0.3)',
    badge: { background: '#0d1014', color: '#e6ebf1', border: '1px solid rgba(230,235,241,0.6)' },
    perforation: 'rgba(230,235,241,0.85)',
    stub: 'linear-gradient(160deg, #1c2026 0%, #2b3139 55%, #13161b 100%)',
    stubInk: '#e9eef4',
    stubMuted: 'rgba(233,238,244,0.6)',
    qrFrame: 'rgba(230,235,241,0.7)',
    swatch: 'linear-gradient(120deg, #5d6670, #f8fafc, #8e97a3)',
  },
  {
    id: 'holographic',
    label: 'Holographic',
    body: 'linear-gradient(125deg, #0a0f22 0%, #0f3b4a 18%, #1d7a8c 32%, #4c2a86 48%, #a52a7f 62%, #1c7a5c 78%, #0a0f22 100%)',
    sheen: null,
    prism: 'linear-gradient(115deg, rgba(103,232,249,0) 0%, rgba(103,232,249,0.32) 20%, rgba(196,181,253,0.38) 38%, rgba(244,114,182,0.32) 56%, rgba(110,231,183,0.34) 74%, rgba(103,232,249,0) 100%)',
    glow: 'rgba(103,232,249,0.4)',
    scanline: 'rgba(103,232,249,0.1)',
    ink: '#f5fdff',
    muted: 'rgba(245,253,255,0.7)',
    rule: 'rgba(103,232,249,0.45)',
    badge: { background: 'rgba(8,12,26,0.75)', color: '#67e8f9', border: '1px solid #67e8f9' },
    perforation: 'rgba(103,232,249,0.9)',
    stub: 'linear-gradient(160deg, #080c1a 0%, #140e28 60%, #06141a 100%)',
    stubInk: '#d9faff',
    stubMuted: 'rgba(217,250,255,0.6)',
    qrFrame: 'rgba(103,232,249,0.8)',
    swatch: 'linear-gradient(120deg, #67e8f9, #c4b5fd, #f472b6, #6ee7b7)',
  },
]

export const PASS_THEME_IDS = PASS_THEMES.map((theme) => theme.id)

export function getPassTheme(id) {
  return PASS_THEMES.find((theme) => theme.id === id) ?? PASS_THEMES[0]
}
