import { formatGigDate, formatGigTimeRange } from '../../lib/bookings'

const LOGO_HEIGHT = { sm: 'h-10', md: 'h-16', lg: 'h-24' }
const LOGO_JUSTIFY = { left: 'justify-start', center: 'justify-center', right: 'justify-end' }
const LOGO_TEXT_ALIGN = { left: 'text-left', center: 'text-center', right: 'text-right' }

// Presentational rider card. Colours are inline so the export clone rasterises the same way as the preview.
export default function RiderCard({ cardRef, rider, brand, logoSrc, accent, preset, style }) {
  const colours = { color: preset.text }
  const muted = { color: preset.muted }
  const rule = { borderColor: preset.rule }
  const hasGig = Boolean(rider.gigId)
  const gig = rider.gigSnapshot
  const artistName = brand.displayName || brand.username || 'Artist'
  const sections = [
    rider.includeHospitality && { key: 'hospitality', title: 'Hospitality Rider', items: rider.hospitalityItems },
    rider.includeTechnical && { key: 'technical', title: 'Technical Rider', items: rider.technicalItems },
  ].filter(Boolean)
  const metaRows = hasGig
    ? [
        ['Event', gig.eventName],
        ['Date', gig.date ? formatGigDate(gig.date) : ''],
        ['Venue', [gig.venue, gig.city].filter(Boolean).join(' · ')],
        ['Set time', formatGigTimeRange(gig)],
      ].filter(([, value]) => value)
    : []
  const contactRows = [brand.bookingEmail, brand.phone].filter(Boolean)
  const inline = style.headerLayout === 'inline'

  const logo = logoSrc && (
    <img src={logoSrc} alt="" className={`${LOGO_HEIGHT[style.logoSize]} w-auto max-w-[45%] object-contain`} />
  )

  return (
    <div
      ref={cardRef}
      className="relative w-full overflow-hidden rounded-[28px] p-10"
      style={{ background: preset.background, ...colours }}
    >
      <header className={`flex flex-col gap-5 border-b pb-8 ${inline ? 'sm:flex-row sm:items-center' : ''} ${LOGO_JUSTIFY[style.logoAlign]}`} style={rule}>
        {logo && <div className={`flex ${LOGO_JUSTIFY[style.logoAlign]}`}>{logo}</div>}
        <div className={`min-w-0 flex-1 ${LOGO_TEXT_ALIGN[style.logoAlign]}`}>
          <p className="text-[11px] font-semibold tracking-[0.22em] uppercase" style={{ color: accent }}>
            {sections.length === 2 ? 'Hospitality & Technical Rider' : sections[0]?.title ?? 'Rider'}
          </p>
          <h1 className="mt-2 text-3xl font-semibold leading-tight tracking-tight">{rider.title}</h1>
          <p className="mt-2 text-sm" style={muted}>
            {artistName}
            {brand.tagline ? ` · ${brand.tagline}` : ''}
          </p>
        </div>
      </header>

      {style.showMeta && (
        <section className="mt-8 rounded-2xl border p-6" style={{ background: preset.panel, ...rule }}>
          {metaRows.length > 0 ? (
            <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
              {metaRows.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[10px] font-semibold tracking-[0.18em] uppercase" style={muted}>
                    {label}
                  </dt>
                  <dd className="mt-1 text-sm font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm" style={muted}>
              Master template, reusable for any gig.
            </p>
          )}
        </section>
      )}

      {sections.map((section) => (
        <section key={section.key} className="mt-10">
          <h2 className="flex items-center gap-3 text-[11px] font-semibold tracking-[0.2em] uppercase" style={{ color: accent }}>
            {section.title}
            <span className="h-px flex-1" style={{ background: accent, opacity: 0.35 }} />
          </h2>
          {section.items.length === 0 ? (
            <p className="mt-4 text-sm" style={muted}>
              No items added yet.
            </p>
          ) : (
            <ul className="mt-4 divide-y" style={rule}>
              {section.items.map((item) => (
                <li key={item.id} className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] sm:gap-6">
                  <span className="text-sm font-semibold">{item.label}</span>
                  {item.detail && (
                    <span className="text-sm leading-relaxed" style={muted}>
                      {item.detail}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      {style.showContact && contactRows.length > 0 && (
        <section className="mt-10 border-t pt-6" style={rule}>
          <p className="text-[10px] font-semibold tracking-[0.18em] uppercase" style={muted}>
            Booking & contact
          </p>
          <p className="mt-2 text-sm">{contactRows.join('  ·  ')}</p>
        </section>
      )}

      {style.showFooter && (
        <footer className="mt-10 flex items-center justify-between border-t pt-5 text-[10px] tracking-[0.2em] uppercase" style={{ ...rule, ...muted }}>
          <span>B.Y.O.M</span>
          <span>{hasGig && gig.date ? formatGigDate(gig.date, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Rider'}</span>
        </footer>
      )}
    </div>
  )
}
