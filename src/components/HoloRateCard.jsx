import { useState } from 'react'
import VerifiedBadge from './VerifiedBadge'
import { formatMoney } from '../lib/format'
import { FINISH_THEMES, formatValidUntil } from '../lib/rateCard'

const DEFAULT_POINTER = { '--rx': '0deg', '--ry': '0deg', '--mx': '30%', '--my': '20%' }

// Holographic rate card. Styles are inline hex and rgba values so html2canvas can rasterise the card for PNG export.
// The pointer drives a tilt and sheen through CSS variables, updated without re-rendering.
export default function HoloRateCard({ card, role, holder, cardRef, interactive = true }) {
  // Cursor tilt only applies on hover-capable devices; touch screens keep the static card.
  const [canTilt] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)').matches)
  const tilts = interactive && canTilt
  const theme = FINISH_THEMES[card.finish] ?? FINISH_THEMES.obsidian
  const services = card.services[role] ?? []
  const validText = formatValidUntil(card.validUntil)

  const handlePointerMove = (event) => {
    if (!tilts) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height))
    const element = event.currentTarget
    element.style.setProperty('--rx', `${((0.5 - y) * 9).toFixed(2)}deg`)
    element.style.setProperty('--ry', `${((x - 0.5) * 11).toFixed(2)}deg`)
    element.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`)
    element.style.setProperty('--my', `${(y * 100).toFixed(1)}%`)
  }

  const resetPointer = (event) => {
    Object.entries(DEFAULT_POINTER).forEach(([key, value]) => event.currentTarget.style.setProperty(key, value))
  }

  const layerStyle = { position: 'absolute', inset: 0, pointerEvents: 'none' }

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={resetPointer}
      style={{ ...DEFAULT_POINTER, perspective: '1200px', width: '100%' }}
    >
      <div
        style={{
          transform: tilts ? 'rotateX(var(--rx)) rotateY(var(--ry))' : 'none',
          transition: 'transform 300ms ease-out',
          transformStyle: 'preserve-3d',
        }}
      >
        <article
          ref={cardRef}
          style={{
            position: 'relative',
            overflow: 'hidden',
            borderRadius: 24,
            padding: 'clamp(20px, 5vw, 28px)',
            width: '100%',
            boxSizing: 'border-box',
            color: '#F4F4F5',
            fontFamily: "'Inter Variable', Inter, ui-sans-serif, system-ui, sans-serif",
            background: theme.base,
            border: `1px solid ${theme.edge}`,
            boxShadow: '0 30px 60px -20px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.12)',
          }}
        >
          {/* Brushed metal texture */}
          <div
            aria-hidden="true"
            style={{
              ...layerStyle,
              background: 'repeating-linear-gradient(60deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 1px, rgba(0,0,0,0) 1px, rgba(0,0,0,0) 3px)',
            }}
          />
          {/* Holographic foil bands */}
          <div aria-hidden="true" style={{ ...layerStyle, background: theme.foil }} />
          {/* Cursor-following specular sheen */}
          <div
            aria-hidden="true"
            style={{
              ...layerStyle,
              background: `radial-gradient(circle at var(--mx) var(--my), ${theme.sheen} 0%, rgba(0,0,0,0) 45%)`,
            }}
          />

          <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              {holder.logo ? (
                <div style={{ width: 150, height: 36, display: 'flex', alignItems: 'center', background: 'transparent' }}>
                  <img src={holder.logo} alt={`${holder.displayName} logo`} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                </div>
              ) : (
                <div
                  aria-hidden="true"
                  style={{
                    width: 46,
                    height: 34,
                    borderRadius: 7,
                    border: '1px solid rgba(255,255,255,0.35)',
                    background: 'linear-gradient(135deg, #E7E5E4 0%, #78716C 50%, #F5F5F4 100%)',
                  }}
                />
              )}
              <span
                style={{
                  fontFamily: "Unbounded, ui-sans-serif, system-ui, sans-serif",
                  fontSize: 11,
                  letterSpacing: '0.3em',
                  color: theme.accent,
                }}
              >
                B.Y.O.M
              </span>
            </div>

            <div>
              <p
                style={{
                  margin: 0,
                  fontSize: 10,
                  letterSpacing: '0.22em',
                  textTransform: 'uppercase',
                  color: theme.accent,
                }}
              >
                {card.label}
              </p>
              <h3
                style={{
                  margin: '8px 0 0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontFamily: "Unbounded, ui-sans-serif, system-ui, sans-serif",
                  fontSize: 'clamp(19px, 5.5vw, 24px)',
                  fontWeight: 600,
                  color: '#FFFFFF',
                }}
              >
                {holder.displayName}
                {holder.verified && <VerifiedBadge className="h-5 w-5 shrink-0" label={`${holder.displayName} is verified`} />}
              </h3>
              <p style={{ margin: '6px 0 0', fontSize: 12, color: '#D4D4D8' }}>
                {[holder.roleLabel, holder.location].filter(Boolean).join(' · ')}
              </p>
            </div>

            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  paddingBottom: 8,
                  fontSize: 9,
                  letterSpacing: '0.2em',
                  textTransform: 'uppercase',
                  color: theme.accent,
                }}
              >
                <span>Service</span>
                <span>Rate</span>
              </div>
              {services.length === 0 && (
                <p style={{ margin: 0, padding: '12px 0', fontSize: 12, color: '#A1A1AA', borderTop: '1px solid rgba(255,255,255,0.10)' }}>
                  No services listed yet.
                </p>
              )}
              {services.map((service) => (
                <div
                  key={service.id}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 16,
                    padding: '12px 0',
                    borderTop: '1px solid rgba(255,255,255,0.10)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <p style={{ margin: 0, fontSize: 14, fontWeight: 500, color: '#FAFAFA' }}>{service.title}</p>
                    {service.deliverable && (
                      <p style={{ margin: '3px 0 0', fontSize: 11, color: '#A1A1AA' }}>{service.deliverable}</p>
                    )}
                  </div>
                  <p style={{ margin: 0, flexShrink: 0, fontSize: 14, fontWeight: 600, color: '#FAFAFA', fontVariantNumeric: 'tabular-nums' }}>
                    {formatMoney(service.rate, card.currency)}
                  </p>
                </div>
              ))}
            </div>

            {card.terms && (
              <p style={{ margin: 0, fontSize: 10, lineHeight: 1.5, color: '#A1A1AA' }}>{card.terms}</p>
            )}

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: 8,
                paddingTop: 14,
                borderTop: '1px solid rgba(255,255,255,0.10)',
                fontSize: 11,
                color: '#D4D4D8',
              }}
            >
              <span>{validText ? `Valid until ${validText}` : 'Validity on request'}</span>
              {holder.bookingEmail && <span>{holder.bookingEmail}</span>}
            </div>
          </div>
        </article>
      </div>
    </div>
  )
}
