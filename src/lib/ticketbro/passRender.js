import QRCode from 'qrcode'

// One layout model drives both the on-screen preview and the PDF, so the two stay in sync.
// All coordinates are millimetres on a 100 x 180 mm pass.
export const PASS_W = 100
export const PASS_H = 180
export const POSTER_H = 56
const NOTCH_Y = 124
const MM_PER_PT = 25.4 / 72
const LOGO_CY = 63
const LOGO_BASE_H = 6.5
const LOGO_MAX_H = 12
const LOGO_MAX_W = 40

export const THEMES = {
  obsidian: {
    label: 'Obsidian Dark',
    description: 'Solid near-black, crisp type',
    dark: true,
    bg: ['#0B0B0E', '#0B0B0E'],
    text: '#FFFFFF',
    muted: '#8A8F98',
    rule: '#2A2A31',
    stub: '#131318',
    ink: '#0B0B0E',
  },
  frosted: {
    label: 'Frosted Glass',
    description: 'Dark gradient with a glass stub',
    dark: true,
    bg: ['#22222C', '#0A0A0F'],
    text: '#FFFFFF',
    muted: '#9AA0AA',
    rule: '#33333D',
    stub: '#16161E',
    ink: '#0B0B0E',
  },
  crisp: {
    label: 'Crisp White',
    description: 'Bright card, high-contrast print',
    dark: false,
    bg: ['#FFFFFF', '#FFFFFF'],
    text: '#0B0B0E',
    muted: '#5B6070',
    rule: '#D9DCE3',
    stub: '#F3F4F7',
    ink: '#0B0B0E',
  },
}

export const ACCENTS = {
  white: { label: 'Pure White', hex: '#FFFFFF' },
  champagne: { label: 'Champagne Gold', hex: '#E8D3A2' },
  silver: { label: 'Silver', hex: '#C0C6CF' },
  emerald: { label: 'Emerald', hex: '#34D399' },
  violet: { label: 'Violet', hex: '#A78BFA' },
}

export const DEFAULT_PASS_DESIGN = {
  theme: 'obsidian',
  accent: 'champagne',
  showPoster: true,
  showLogos: true,
  showVenue: true,
  showGuestName: true,
  showPassNumber: true,
  custom_cover_url: '',
  organizer_logo_scale: null,
  venue_logo_scale: null,
  organizer_logo_tone: null,
  venue_logo_tone: null,
  text_align: 'left',
  cover_position_x: 50,
  cover_position_y: 50,
  doorNote: 'Show this pass and QR code at entry.',
}

// null means inherit the event default.
export const LOGO_TONES = ['original', 'white', 'black']
export const LOGO_SCALE_MIN = 0.5
export const LOGO_SCALE_MAX = 2.5

export const PASS_LABEL_PRESETS = ['Complimentary', 'Guest List', 'Press', 'VIP', 'Artist', 'Staff']

function clampPercent(value) {
  const number = Number(value)
  return Number.isFinite(number) ? Math.min(100, Math.max(0, number)) : 50
}

export function normalizePassDesign(raw) {
  const design = { ...DEFAULT_PASS_DESIGN, ...(raw && typeof raw === 'object' ? raw : {}) }
  if (!THEMES[design.theme]) design.theme = DEFAULT_PASS_DESIGN.theme
  if (!ACCENTS[design.accent]) design.accent = DEFAULT_PASS_DESIGN.accent
  design.doorNote = String(design.doorNote ?? '').slice(0, 80)
  design.custom_cover_url = typeof design.custom_cover_url === 'string' ? design.custom_cover_url : ''
  for (const side of ['organizer', 'venue']) {
    const scale = design[`${side}_logo_scale`]
    design[`${side}_logo_scale`] =
      scale == null || Number.isNaN(Number(scale)) ? null : Math.min(LOGO_SCALE_MAX, Math.max(LOGO_SCALE_MIN, Number(scale)))
    if (!LOGO_TONES.includes(design[`${side}_logo_tone`])) design[`${side}_logo_tone`] = null
  }
  design.text_align = design.text_align === 'center' ? 'center' : 'left'
  design.cover_position_x = clampPercent(design.cover_position_x)
  design.cover_position_y = clampPercent(design.cover_position_y)
  return design
}

// Pure white on the white theme would disappear, so the pill switches to ink there.
function accentColor(design) {
  if (design.accent === 'white' && design.theme === 'crisp') return '#0B0B0E'
  return ACCENTS[design.accent].hex
}

function truncate(text, max) {
  const value = String(text ?? '').trim()
  return value.length > max ? `${value.slice(0, max - 3)}...` : value
}

function pad(number) {
  return String(number).padStart(2, '0')
}

function formatPassDate(startsAt) {
  if (!startsAt) return ''
  const start = new Date(startsAt)
  if (Number.isNaN(start.getTime())) return ''
  const day = start.toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  const time = start.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })
  return `${day} • ${time}`
}

function mixHex(from, to, t) {
  const a = parseInt(from.slice(1), 16)
  const b = parseInt(to.slice(1), 16)
  const channel = (shift) => {
    const x = (a >> shift) & 255
    const y = (b >> shift) & 255
    return Math.round(x + (y - x) * t)
  }
  return `#${[16, 8, 0].map((shift) => channel(shift).toString(16).padStart(2, '0')).join('').toUpperCase()}`
}

const PILL_Y = 71.5
const PILL_H = 5.2
const PILL_PT = 6.5
const PILL_TRACK_EM = 0.2
const PILL_PAD = 4
const CAP_RATIO = 0.716
const MAX_PILL_W = PASS_W - 8

let measureCtx = null

// Width of uppercase text in mm, measured with the same bold sans metrics the PDF uses.
function measureTextMm(text, sizeMm) {
  if (typeof document === 'undefined') return text.length * sizeMm * 0.68
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d')
  measureCtx.font = '700 100px Helvetica, Arial, sans-serif'
  return (measureCtx.measureText(text).width / 100) * sizeMm
}

// Dark themes: accent glass with hairline. Crisp White: neutral ink tint.
function pillStyle(theme, accent) {
  if (theme.dark) return { text: accent, tint: accent, alpha: [0.12, 0.35] }
  return { text: '#18181B', tint: '#0B0B0E', alpha: [0.06, 0.15] }
}

function buildPill(label, theme, accent) {
  const sizeMm = PILL_PT * MM_PER_PT
  const track = PILL_TRACK_EM * sizeMm
  const textW = measureTextMm(label, sizeMm) + track * Math.max(0, label.length - 1)
  const w = Math.min(MAX_PILL_W, textW + PILL_PAD * 2)
  const style = pillStyle(theme, accent)
  const bg = mixHex(theme.bg[0], theme.bg[1], PILL_Y / PASS_H)
  return {
    t: 'pill',
    x: (PASS_W - w) / 2,
    y: PILL_Y,
    w,
    h: PILL_H,
    r: PILL_H / 2,
    fill: mixHex(bg, style.tint, style.alpha[0]),
    stroke: mixHex(bg, style.tint, style.alpha[1]),
    strokeW: 0.25,
    text: label,
    size: PILL_PT,
    color: style.text,
    tracking: track,
  }
}

// pass: { eventTitle, startsAt, venueName, venueAddress, guestName, passNumber, passTotal, passLabel, shortCode, qrSrc, assets }
export function buildPassLayout(pass, rawDesign) {
  const design = normalizePassDesign(rawDesign)
  const theme = THEMES[design.theme]
  const accent = accentColor(design)
  const els = []

  if (theme.bg[0] === theme.bg[1]) {
    els.push({ t: 'rect', x: 0, y: 0, w: PASS_W, h: PASS_H, fill: theme.bg[0] })
  } else {
    els.push({ t: 'grad', x: 0, y: 0, w: PASS_W, h: PASS_H, from: theme.bg[0], to: theme.bg[1] })
  }

  // Cover header with a dark bottom fade baked into the image on dark themes.
  if (design.showPoster && pass.assets?.poster) {
    els.push({ t: 'img', x: 0, y: 0, w: PASS_W, h: POSTER_H, src: pass.assets.poster.src })
  } else {
    els.push({ t: 'rect', x: 0, y: 0, w: PASS_W, h: POSTER_H, fill: theme.stub })
  }

  // Logos: transparent, no backgrounds, one centred strip with a hairline between the two.
  if (design.showLogos) {
    const logos = [pass.assets?.organizerLogo, pass.assets?.venueLogo].filter(Boolean).map(fitLogo)
    const gap = 6
    const total = logos.reduce((sum, logo) => sum + logo.w, 0) + (logos.length > 1 ? gap : 0)
    let x = (PASS_W - total) / 2
    logos.forEach((logo, index) => {
      if (index === 1) {
        els.push({ t: 'rect', x: x + gap / 2 - 0.125, y: LOGO_CY - 4.5, w: 0.25, h: 9, fill: theme.rule })
        x += gap
      }
      els.push({ t: 'img', x, y: LOGO_CY - logo.h / 2, w: logo.w, h: logo.h, src: logo.src })
      x += logo.w
    })
  }

  // Centred under the logo strip.
  const label = String(pass.passLabel || 'Pass').toUpperCase().slice(0, 24)
  els.push(buildPill(label, theme, accent))

  // Event details. Centred or left-aligned by text_align; the date always sits on its own line.
  const textAlign = design.text_align === 'center' ? 'center' : 'left'
  els.push({ t: 'text', x: 4, y: 79.5, w: 92, h: 8, text: truncate(pass.eventTitle || 'TicketBro event', 30), size: 20, weight: 'bold', color: theme.text, align: textAlign })
  if (design.showVenue) {
    const when = formatPassDate(pass.startsAt)
    if (when) els.push({ t: 'text', x: 4, y: 89, w: 92, h: 4.5, text: when, size: 9, color: theme.text, align: textAlign })
    if (pass.venueName) els.push({ t: 'text', x: 4, y: 94.5, w: 92, h: 4, text: truncate(pass.venueName, 40), size: 8.5, color: theme.muted, align: textAlign })
    if (pass.venueAddress) els.push({ t: 'text', x: 4, y: 99, w: 92, h: 3.6, text: truncate(pass.venueAddress, 52), size: 7.5, color: theme.muted, align: textAlign })
  }

  // Guest block.
  els.push({ t: 'rect', x: 4, y: 104.5, w: 92, h: 0.25, fill: theme.rule })
  if (design.showGuestName) {
    els.push({ t: 'text', x: 4, y: 107.5, w: 92, h: 3, text: 'ADMIT', size: 6.5, color: theme.muted, align: textAlign })
    els.push({ t: 'text', x: 4, y: 111, w: 92, h: 8, text: truncate(pass.guestName || 'Admit one', 26), size: 16, weight: 'bold', color: theme.text, align: textAlign })
  }
  if (design.showPassNumber && pass.passNumber) {
    const total = pass.passTotal ? ` / ${pad(pass.passTotal)}` : ''
    const centred = textAlign === 'center'
    els.push({ t: 'text', x: 4, y: centred ? 119.6 : 107.5, w: 92, h: 3, text: `PASS ${pad(pass.passNumber)}${total}`, size: 6.5, color: theme.muted, align: centred ? 'center' : 'right' })
  }

  // Tear-off stub with notches.
  els.push({ t: 'rect', x: 0, y: NOTCH_Y, w: PASS_W, h: PASS_H - NOTCH_Y, fill: theme.stub })
  els.push({ t: 'dash', x1: 4, y1: NOTCH_Y, x2: PASS_W - 4, y2: NOTCH_Y, color: theme.rule })
  const notchFill = mixHex(theme.bg[0], theme.bg[1], NOTCH_Y / PASS_H)
  els.push({ t: 'circle', cx: 0, cy: NOTCH_Y, r: 3, fill: notchFill })
  els.push({ t: 'circle', cx: PASS_W, cy: NOTCH_Y, r: 3, fill: notchFill })

  const boxS = 38
  const boxX = (PASS_W - boxS) / 2
  const boxY = 129
  els.push({ t: 'rect', x: boxX, y: boxY, w: boxS, h: boxS, fill: '#FFFFFF', r: 2 })
  if (pass.qrSrc) els.push({ t: 'img', x: boxX + 2, y: boxY + 2, w: boxS - 4, h: boxS - 4, src: pass.qrSrc })

  if (pass.shortCode) {
    els.push({ t: 'text', x: 0, y: 169, w: PASS_W, h: 4, text: pass.shortCode, size: 9, weight: 'bold', color: theme.text, align: 'center' })
  }
  if (design.doorNote) {
    els.push({ t: 'text', x: 4, y: 174.5, w: 92, h: 3, text: truncate(design.doorNote, 70), size: 6, color: theme.muted, align: textAlign })
  }

  return { w: PASS_W, h: PASS_H, els }
}

// Image pipeline ------------------------------------------------------------

const imageCache = new Map()
const qrCache = new Map()

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Image could not be loaded'))
    img.src = url
  })
}

function hexToRgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`
}

// Logos are never drawn on a pill. Tone recolours every visible pixel and keeps alpha.
function fitLogo(asset) {
  let h = Math.min(LOGO_MAX_H, LOGO_BASE_H * (asset.scale ?? 1))
  let w = h * asset.aspect
  if (w > LOGO_MAX_W) {
    w = LOGO_MAX_W
    h = w / asset.aspect
  }
  return { src: asset.src, w, h }
}

// cover: crops to the pass header ratio, optional fade into fadeTo. contain: keeps the logo's own ratio.
// tone: 'white' | 'black' recolours logo pixels, keeping their transparency.
function prepareImage(url, { cover = false, ratio = 1, fadeTo = null, tone = null, pos = { x: 50, y: 50 } }) {
  const key = `${url}|${cover ? `${ratio.toFixed(4)}|${fadeTo ?? '-'}|${pos.x}|${pos.y}` : 'contain'}|${tone ?? '-'}`
  if (!imageCache.has(key)) {
    imageCache.set(key, (async () => {
      try {
        const img = await loadImage(url)
        const srcW = img.naturalWidth
        const srcH = img.naturalHeight
        let sx = 0
        let sy = 0
        let sw = srcW
        let sh = srcH
        let cw
        let ch
        if (cover) {
          // Matches CSS object-fit: cover with object-position x% y%.
          if (srcW / srcH > ratio) {
            sw = srcH * ratio
            sx = (srcW - sw) * (pos.x / 100)
          } else {
            sh = srcW / ratio
            sy = (srcH - sh) * (pos.y / 100)
          }
          cw = 1200
          ch = Math.round(1200 / ratio)
        } else {
          cw = Math.min(srcW, 800)
          ch = Math.round((srcH * cw) / srcW)
        }
        const canvas = document.createElement('canvas')
        canvas.width = cw
        canvas.height = ch
        const context = canvas.getContext('2d')
        if (cover) {
          context.fillStyle = fadeTo ?? '#FFFFFF'
          context.fillRect(0, 0, cw, ch)
        }
        context.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch)
        if (cover && fadeTo) {
          const fadeTop = ch * 0.4
          const gradient = context.createLinearGradient(0, fadeTop, 0, ch)
          gradient.addColorStop(0, hexToRgba(fadeTo, 0))
          gradient.addColorStop(0.5, hexToRgba(fadeTo, 0.6))
          gradient.addColorStop(1, hexToRgba(fadeTo, 1))
          context.fillStyle = gradient
          context.fillRect(0, fadeTop, cw, ch - fadeTop)
        }
        if (tone) {
          const data = context.getImageData(0, 0, cw, ch)
          const value = tone === 'white' ? 255 : 0
          for (let i = 0; i < data.data.length; i += 4) {
            if (data.data[i + 3] === 0) continue
            data.data[i] = value
            data.data[i + 1] = value
            data.data[i + 2] = value
          }
          context.putImageData(data, 0, 0)
        }
        return {
          src: canvas.toDataURL(cover ? 'image/jpeg' : 'image/png', 0.92),
          aspect: cw / ch,
        }
      } catch {
        // Missing or CORS-blocked images are skipped rather than failing the pass.
        return null
      }
    })())
  }
  return imageCache.get(key)
}

// Design overrides win; otherwise the event's scale and invert flag apply.
function resolveLogo(design, event, side) {
  const scale = design[`${side}_logo_scale`] ?? (Number(event?.[`${side}LogoScale`]) || 1)
  const tone = design[`${side}_logo_tone`] ?? (event?.[`${side}LogoInvert`] ? 'white' : 'original')
  return { scale, tone }
}

function toneValue(tone) {
  return tone === 'white' || tone === 'black' ? tone : null
}

function withScale(asset, scale) {
  return asset ? { ...asset, scale } : null
}

export async function preparePassAssets(event, rawDesign) {
  const design = normalizePassDesign(rawDesign)
  const theme = THEMES[design.theme]
  const coverUrl = design.custom_cover_url || event?.posterUrl
  const fadeTo = theme.dark ? mixHex(theme.bg[0], theme.bg[1], POSTER_H / PASS_H) : null
  const organizer = resolveLogo(design, event, 'organizer')
  const venue = resolveLogo(design, event, 'venue')
  const [poster, organizerLogo, venueLogo] = await Promise.all([
    design.showPoster && coverUrl
      ? prepareImage(coverUrl, {
          cover: true,
          ratio: PASS_W / POSTER_H,
          fadeTo,
          pos: { x: design.cover_position_x, y: design.cover_position_y },
        })
      : null,
    design.showLogos && event?.organizerLogoUrl
      ? prepareImage(event.organizerLogoUrl, { tone: toneValue(organizer.tone) })
      : null,
    design.showLogos && event?.venueLogoUrl
      ? prepareImage(event.venueLogoUrl, { tone: toneValue(venue.tone) })
      : null,
  ])
  return {
    poster,
    organizerLogo: withScale(organizerLogo, organizer.scale),
    venueLogo: withScale(venueLogo, venue.scale),
  }
}

export function makeQrDataUrl(token) {
  if (!qrCache.has(token)) {
    qrCache.set(token, QRCode.toDataURL(token, { margin: 2, width: 480, errorCorrectionLevel: 'Q' }))
  }
  return qrCache.get(token)
}

// Maps an event plus one issued pass into the layout input.
export function passModel({ event, ticket, passTotal, passLabel, qrSrc, assets }) {
  return {
    eventTitle: event?.title ?? '',
    startsAt: event?.startsAt,
    venueName: event?.venueName ?? '',
    venueAddress: event?.venueAddress ?? '',
    guestName: ticket?.holderName ?? '',
    passNumber: ticket?.passNumber,
    passTotal,
    passLabel,
    shortCode: ticket?.shortCode ?? '',
    qrSrc,
    assets,
  }
}

// Builds one layout per ticket. Images and QR codes are prepared once and reused.
export async function buildPassLayouts({ event, design, passLabel, passTotal, tickets, assets }) {
  const resolvedAssets = assets ?? (await preparePassAssets(event, design))
  const qrs = await Promise.all(tickets.map((ticket) => makeQrDataUrl(ticket.qrToken)))
  return tickets.map((ticket, index) =>
    buildPassLayout(passModel({ event, ticket, passTotal, passLabel, qrSrc: qrs[index], assets: resolvedAssets }), design),
  )
}

// PDF export -----------------------------------------------------------------

const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function drawLayout(ctx, layout, ox, oy) {
  const { doc } = ctx
  for (const el of layout.els) {
    switch (el.t) {
      case 'rect': {
        doc.setFillColor(...rgb(el.fill))
        if (el.r) doc.roundedRect(ox + el.x, oy + el.y, el.w, el.h, el.r, el.r, 'F')
        else doc.rect(ox + el.x, oy + el.y, el.w, el.h, 'F')
        break
      }
      case 'grad': {
        const steps = 60
        const stepH = el.h / steps
        for (let i = 0; i < steps; i += 1) {
          doc.setFillColor(...rgb(mixHex(el.from, el.to, (i + 0.5) / steps)))
          doc.rect(ox + el.x, oy + el.y + i * stepH, el.w, stepH + 0.05, 'F')
        }
        break
      }
      case 'img': {
        const format = el.src.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG'
        if (!ctx.aliases.has(el.src)) ctx.aliases.set(el.src, `img${ctx.aliases.size + 1}`)
        doc.addImage(el.src, format, ox + el.x, oy + el.y, el.w, el.h, ctx.aliases.get(el.src))
        break
      }
      case 'text': {
        const sizeMm = el.size * MM_PER_PT
        doc.setFont('helvetica', el.weight === 'bold' ? 'bold' : 'normal')
        doc.setFontSize(el.size)
        doc.setTextColor(...rgb(el.color))
        const baseline = el.h ? el.y + el.h / 2 + sizeMm * 0.35 : el.y + sizeMm * 0.8
        const align = el.align ?? 'left'
        const x = align === 'center' ? el.x + el.w / 2 : align === 'right' ? el.x + el.w : el.x
        doc.text(String(el.text), ox + x, oy + baseline, { align })
        break
      }
      case 'pill': {
        doc.setFillColor(...rgb(el.fill))
        doc.setDrawColor(...rgb(el.stroke))
        doc.setLineWidth(el.strokeW)
        doc.roundedRect(ox + el.x, oy + el.y, el.w, el.h, el.r, el.r, 'FD')
        const sizeMm = el.size * MM_PER_PT
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(el.size)
        doc.setTextColor(...rgb(el.color))
        const chars = [...el.text]
        const widths = chars.map((ch) => doc.getTextWidth(ch))
        const total = widths.reduce((sum, w) => sum + w, 0) + el.tracking * Math.max(0, chars.length - 1)
        let cursor = ox + el.x + (el.w - total) / 2
        const baseline = oy + el.y + el.h / 2 + (sizeMm * CAP_RATIO) / 2
        chars.forEach((ch, index) => {
          doc.text(ch, cursor, baseline)
          cursor += widths[index] + el.tracking
        })
        break
      }
      case 'circle': {
        doc.setFillColor(...rgb(el.fill))
        doc.circle(ox + el.cx, oy + el.cy, el.r, 'F')
        break
      }
      case 'dash': {
        doc.setDrawColor(...rgb(el.color))
        doc.setLineWidth(0.3)
        doc.setLineDashPattern([1, 1], 0)
        doc.line(ox + el.x1, oy + el.y1, ox + el.x2, oy + el.y2)
        doc.setLineDashPattern([], 0)
        break
      }
      default:
        break
    }
  }
}

// sheet: 'card' writes one 100 x 180 mm pass per page. 'a4' places two passes side by side on each A4 page.
export async function exportPassesPdf({ layouts, sheet = 'card', fileName = 'passes.pdf' }) {
  if (!layouts.length) return
  const { jsPDF } = await import('jspdf')
  const aliases = new Map()

  if (sheet === 'a4') {
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
    const slotsX = [5, 105]
    const slotY = (297 - PASS_H) / 2
    layouts.forEach((layout, index) => {
      if (index > 0 && index % 2 === 0) doc.addPage('a4', 'portrait')
      drawLayout({ doc, aliases }, layout, slotsX[index % 2], slotY)
    })
    doc.save(fileName)
    return
  }

  const doc = new jsPDF({ unit: 'mm', format: [PASS_W, PASS_H], orientation: 'portrait' })
  layouts.forEach((layout, index) => {
    if (index > 0) doc.addPage([PASS_W, PASS_H], 'portrait')
    drawLayout({ doc, aliases }, layout, 0, 0)
  })
  doc.save(fileName)
}
