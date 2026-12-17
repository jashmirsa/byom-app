import { PASS_W, PASS_H } from '../../../lib/ticketbro/passRender'

// Renders a layout from buildPassLayout. Units are mm, mapped to cqw so the preview scales to any width.
const box = (x, y, w, h) => ({
  position: 'absolute',
  left: `${(x / PASS_W) * 100}cqw`,
  top: `${(y / PASS_W) * 100}cqw`,
  width: w == null ? undefined : `${(w / PASS_W) * 100}cqw`,
  height: h == null ? undefined : `${(h / PASS_W) * 100}cqw`,
})

const mm = (value) => `${(value / PASS_W) * 100}cqw`

const JUSTIFY = { left: 'flex-start', center: 'center', right: 'flex-end' }

function Element({ el }) {
  switch (el.t) {
    case 'rect':
      return (
        <div
          style={{
            ...box(el.x, el.y, el.w, el.h),
            background: el.fill,
            borderRadius: el.r ? mm(el.r) : 0,
          }}
        />
      )
    case 'grad':
      return <div style={{ ...box(el.x, el.y, el.w, el.h), background: `linear-gradient(${el.from}, ${el.to})` }} />
    case 'img':
      return (
        <img
          src={el.src}
          alt=""
          draggable={false}
          style={{ ...box(el.x, el.y, el.w, el.h), display: 'block', objectFit: 'contain' }}
        />
      )
    case 'text': {
      const height = el.h ?? el.size * (25.4 / 72) * 1.25
      return (
        <div
          style={{
            ...box(el.x, el.y, el.w, height),
            display: 'flex',
            alignItems: 'center',
            justifyContent: JUSTIFY[el.align ?? 'left'],
            minWidth: 0,
            fontFamily: 'Helvetica, Arial, sans-serif',
            fontSize: mm(el.size * (25.4 / 72)),
            fontWeight: el.weight === 'bold' ? 700 : 400,
            color: el.color,
            lineHeight: 1,
          }}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{el.text}</span>
        </div>
      )
    }
    case 'pill':
      return (
        <div
          style={{
            ...box(el.x, el.y, el.w, el.h),
            boxSizing: 'border-box',
            background: el.fill,
            border: `${mm(el.strokeW)} solid ${el.stroke}`,
            borderRadius: mm(el.r),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            paddingLeft: mm(el.tracking),
            whiteSpace: 'nowrap',
            fontFamily: 'Helvetica, Arial, sans-serif',
            fontSize: mm(el.size * (25.4 / 72)),
            fontWeight: 700,
            letterSpacing: mm(el.tracking),
            color: el.color,
            lineHeight: 1,
          }}
        >
          {el.text}
        </div>
      )
    case 'circle':
      return (
        <div
          style={{
            ...box(el.cx - el.r, el.cy - el.r, el.r * 2, el.r * 2),
            borderRadius: '50%',
            background: el.fill,
          }}
        />
      )
    case 'dash':
      return (
        <div
          style={{
            ...box(el.x1, el.y1, el.x2 - el.x1, 0),
            borderTop: `${mm(0.3)} dashed ${el.color}`,
          }}
        />
      )
    default:
      return null
  }
}

export default function PassCanvas({ layout, className = '', children = null }) {
  if (!layout) {
    return (
      <div
        className={`flex w-full items-center justify-center rounded-[18px] border border-white/[0.08] bg-white/[0.03] text-xs text-[#8A8F98] ${className}`}
        style={{ aspectRatio: `${PASS_W} / ${PASS_H}` }}
      >
        Rendering preview...
      </div>
    )
  }
  return (
    <div
      className={`relative w-full overflow-hidden rounded-[18px] shadow-2xl shadow-black/60 ${className}`}
      style={{ aspectRatio: `${PASS_W} / ${PASS_H}`, containerType: 'inline-size' }}
    >
      {layout.els.map((el, index) => (
        <Element key={index} el={el} />
      ))}
      {children}
    </div>
  )
}
