import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Calendar, Check, Copy, ExternalLink, Maximize2, MapPin, ShieldCheck, Ticket, X } from 'lucide-react'
import SocialPlatformIcon from '../../../components/SocialPlatformIcon'
import { useAuth } from '../../../context/AuthContext'
import { getAffiliateRef, rememberAffiliateRef } from '../../../lib/ticketbro/attribution'
import { SOCIAL_PLATFORM_LABEL } from '../../../lib/ticketbro/branding'
import { fetchLineup, fetchPublicEvent, fetchPublicSoldCounts, fetchTiers, quoteTickets } from '../../../lib/ticketbro/data'
import { formatCents, sanitizeRichHtml } from '../../../lib/ticketbro/money'
import { BTN_PRIMARY, ConfirmTag, ErrorNote, MicroTag, PANEL, RoleTag } from '../components/TicketBroUi'
import PublicCheckout from './PublicCheckout'
import PublicTicketCard from './PublicTicketCard'

const MAX_PER_ORDER = 20
const EMPTY_PROMO = { open: false, input: '', applied: '', staged: '', busy: false, error: '' }
const DARK_MAP_FILTER = 'invert(0.92) hue-rotate(180deg) saturate(0.6) brightness(0.9)'
const GLASS_CARD = 'rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 sm:p-5'
const SECTION_LABEL = 'mb-3 text-[10px] font-medium tracking-[0.18em] text-zinc-500 uppercase'
const ROLE_SHORT = { Headliner: 'Headliner', 'Event Host': 'Event Host', MC: 'MC', 'Event Host / MC': 'Event Host', 'Supporting DJ': 'Supporting', 'Guest Act': 'Guest' }

const formatWhen = (iso) =>
  iso ? new Date(iso).toLocaleString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''

const safeHref = (url) => {
  const trimmed = (url ?? '').trim()
  if (!trimmed) return null
  const full = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`
  return /^https?:\/\//i.test(full) ? full : null
}

const remainingFor = (tier, soldCount) => (tier.quantityCap == null ? null : Math.max(0, tier.quantityCap - soldCount))

const GEO_NOISE = /municipality|metropolitan|province|district|country|south africa|\b\d{4}\b/i
const shortAddress = (address, venueName) => {
  if (!address) return ''
  const venue = (venueName ?? '').trim().toLowerCase()
  return address
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part && !GEO_NOISE.test(part) && part.toLowerCase() !== venue)
    .slice(0, 2)
    .join(', ')
}

function LogoTile({ label, src, alt, invert, scale = 1, large = false }) {
  return (
    <div className="space-y-2">
      <span className="block text-[9px] font-medium tracking-[0.18em] text-zinc-500 uppercase">{label}</span>
      <img
        src={src}
        alt={alt}
        style={{ transform: `scale(${scale})` }}
        className={`w-auto max-w-[120px] object-contain ${large ? 'max-h-11 sm:max-h-12' : 'max-h-10 sm:max-h-11'} ${invert ? 'brightness-0 invert' : ''}`}
      />
    </div>
  )
}

function NotLive({ slug, isOwner }) {
  return (
    <div className={`${PANEL} mx-auto mt-24 max-w-md space-y-3 p-8 text-center`}>
      <h1 className="text-xl font-semibold text-white">Event not live yet</h1>
      <p className="text-sm text-[#8A8F98]">This event is still a draft. Check back once the organizer publishes it.</p>
      {isOwner && (
        <Link to={`/e/${slug}?preview=true`} className="inline-block text-sm text-violet-300 hover:text-violet-200">
          Open preview as organizer
        </Link>
      )}
    </div>
  )
}

export default function PublicEventPage() {
  const { slug } = useParams()
  const [searchParams] = useSearchParams()
  const { currentUser } = useAuth()
  const previewRequested = searchParams.get('preview') === 'true'
  const refParam = searchParams.get('ref')?.trim().toLowerCase() ?? ''

  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [tiers, setTiers] = useState([])
  const [soldCounts, setSoldCounts] = useState({})
  const [lineup, setLineup] = useState([])
  const [quantities, setQuantities] = useState({})
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [bannerOpen, setBannerOpen] = useState(true)
  const [quote, setQuote] = useState(null)
  const [quoteError, setQuoteError] = useState('')
  // A ?promo=CODE link stages the code. It is applied once the buyer has selected tickets and the code validates.
  const [promo, setPromo] = useState(() => ({ ...EMPTY_PROMO, staged: searchParams.get('promo')?.trim().toUpperCase() ?? '' }))
  const [now, setNow] = useState(() => Date.now())
  const [copied, setCopied] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(null)
  const [selectedArtist, setSelectedArtist] = useState(null)
  const [flyerOpen, setFlyerOpen] = useState(false)

  useEffect(() => {
    if (!flyerOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setFlyerOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [flyerOpen])

  useEffect(() => {
    if (!selectedArtist) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedArtist(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedArtist])

  const isOwner = !!currentUser && event?.userId === currentUser.id
  const showPreview = isOwner && previewRequested
  const canView = !!event && (event.isPublished || showPreview)
  const ref = refParam || (event ? getAffiliateRef(slug) : '')

  useEffect(() => {
    if (refParam) rememberAffiliateRef(slug, refParam)
  }, [slug, refParam])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')
    fetchPublicEvent(slug)
      .then(async (loaded) => {
        if (cancelled) return
        setEvent(loaded)
        if (!loaded || !(loaded.isPublished || loaded.userId === currentUser?.id)) return
        const [tierRows, sold, lineupRows] = await Promise.all([
          fetchTiers(loaded.id),
          fetchPublicSoldCounts(slug),
          fetchLineup(loaded.id),
        ])
        if (cancelled) return
        setTiers(tierRows)
        setSoldCounts(sold)
        setLineup(lineupRows)
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [slug, currentUser?.id])

  const refreshSoldCounts = () => {
    fetchPublicSoldCounts(slug).then(setSoldCounts).catch(() => {})
  }

  const visibleTiers = useMemo(() => tiers.filter((tier) => !tier.isHidden && !tier.phase?.isHidden), [tiers])

  const maxFor = (tier) => {
    const remaining = remainingFor(tier, soldCounts[tier.id] ?? 0)
    return Math.min(MAX_PER_ORDER, remaining ?? MAX_PER_ORDER)
  }

  const setQuantity = (tier, next) => {
    setQuantities((current) => ({ ...current, [tier.id]: Math.max(0, Math.min(next, maxFor(tier))) }))
  }

  const lines = visibleTiers
    .filter((tier) => (quantities[tier.id] ?? 0) > 0)
    .map((tier) => ({ tier, quantity: quantities[tier.id] }))
  const totalCents = lines.reduce((sum, line) => sum + line.tier.priceCents * line.quantity, 0)
  const totalQuantity = lines.reduce((sum, line) => sum + line.quantity, 0)

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (!event) return
    const items = visibleTiers
      .filter((tier) => (quantities[tier.id] ?? 0) > 0)
      .map((tier) => ({ tierId: tier.id, quantity: quantities[tier.id] }))
    if (items.length === 0) {
      setQuote(null)
      setQuoteError('')
      return
    }
    let cancelled = false
    quoteTickets({ slug, items, promoCode: promo.applied })
      .then((next) => {
        if (!cancelled) {
          setQuote(next)
          setQuoteError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setQuote(null)
          setQuoteError(err.message)
        }
      })
    return () => {
      cancelled = true
    }
  }, [event, slug, visibleTiers, quantities, promo.applied])

  const applyPromo = async () => {
    const code = promo.input.trim()
    if (!code) return
    setPromo((current) => ({ ...current, busy: true, error: '' }))
    try {
      await quoteTickets({ slug, items: lines.map((line) => ({ tierId: line.tier.id, quantity: line.quantity })), promoCode: code })
      setPromo({ open: false, input: '', applied: code, busy: false, error: '' })
    } catch (err) {
      setPromo((current) => ({ ...current, busy: false, error: err.message }))
    }
  }

  useEffect(() => {
    if (!event || !promo.staged) return
    const items = visibleTiers
      .filter((tier) => (quantities[tier.id] ?? 0) > 0)
      .map((tier) => ({ tierId: tier.id, quantity: quantities[tier.id] }))
    if (items.length === 0) return
    const code = promo.staged
    let cancelled = false
    setPromo((current) => ({ ...current, busy: true, error: '' }))
    quoteTickets({ slug, items, promoCode: code })
      .then(() => {
        if (!cancelled) setPromo((current) => ({ ...current, applied: code, staged: '', busy: false }))
      })
      .catch((err) => {
        if (!cancelled) setPromo((current) => ({ ...current, staged: '', busy: false, error: err.message }))
      })
    return () => {
      cancelled = true
    }
  }, [event, slug, visibleTiers, quantities, promo.staged])

  const publicUrl = `${window.location.origin}/e/${slug}`
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-[#070709] text-sm text-zinc-400">Loading event…</div>

  if (loadError) {
    return (
      <div className="min-h-screen bg-[#070709] p-6">
        <div className="mx-auto mt-24 max-w-md">
          <ErrorNote>{loadError}</ErrorNote>
        </div>
      </div>
    )
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-[#070709] p-6 text-center">
        <div className={`${PANEL} mx-auto mt-24 max-w-md p-8`}>
          <h1 className="text-xl font-semibold text-white">Event not found</h1>
          <p className="mt-2 text-sm text-[#8A8F98]">The link may be wrong, or the event was removed.</p>
        </div>
      </div>
    )
  }

  if (!canView) {
    return (
      <div className="min-h-screen bg-[#070709] p-6">
        <NotLive slug={event.slug} isOwner={isOwner} />
      </div>
    )
  }

  const startLabel = formatWhen(event.startsAt)
  const endLabel = formatWhen(event.endsAt)
  const hasMap = event.showLocation && event.venueLat != null && event.venueLng != null
  const mapSrc = hasMap
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${event.venueLng - 0.01}%2C${event.venueLat - 0.01}%2C${event.venueLng + 0.01}%2C${event.venueLat + 0.01}&layer=mapnik&marker=${event.venueLat}%2C${event.venueLng}`
    : null
  const websiteHref = safeHref(event.websiteUrl)
  const socialItems = (event.socialLinks ?? []).flatMap((link) => {
    const href = safeHref(link.url)
    const label = SOCIAL_PLATFORM_LABEL[link.platform]
    return href && label ? [{ key: link.platform, label, href }] : []
  })
  const sponsors = (event.sponsors ?? []).filter((sponsor) => sponsor.logo_url || sponsor.name)

  return (
    <div className="relative min-h-screen bg-[#070709] pb-28 text-white">
      {event.posterUrl && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 h-[520px] overflow-hidden">
          <img src={event.posterUrl} alt="" className="h-full w-full scale-125 object-cover opacity-25 blur-3xl" />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#070709]" />
        </div>
      )}

      {showPreview && bannerOpen && (
        <div className="sticky top-0 z-40 flex items-center gap-3 border-b border-white/[0.08] bg-black/60 px-4 py-2.5 text-xs text-zinc-200 backdrop-blur-xl">
          <span className="min-w-0 flex-1 truncate">
            <span className="font-medium text-white">Preview Mode — {event.isPublished ? 'Live Event' : 'Draft Event'}</span>
            <span className="text-zinc-400"> • Test checkout enabled (no real charge)</span>
          </span>
          <Link to="/ticketbro" className="shrink-0 rounded-lg px-2.5 py-1 font-medium text-zinc-300 hover:bg-white/[0.06] hover:text-white">
            Dashboard
          </Link>
          <Link to={`/ticketbro/events/${event.id}/overview`} className="shrink-0 rounded-lg px-2.5 py-1 font-medium text-violet-300 ring-1 ring-violet-500/30 hover:bg-violet-500/10">
            Back to Editor
          </Link>
          <button type="button" aria-label="Dismiss preview banner" onClick={() => setBannerOpen(false)} className="shrink-0 rounded-lg p-1 text-zinc-400 hover:text-white">
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {event.coverPhotoUrl && (
        <div className="relative h-56 w-full overflow-hidden sm:h-68 md:h-80">
          <img src={event.coverPhotoUrl} alt="" className="h-full w-full object-cover object-center" />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(to bottom, rgba(7,7,9,0.2) 0%, rgba(7,7,9,0.55) 70%, #070709 100%), radial-gradient(ellipse at center, transparent 45%, rgba(7,7,9,0.6) 100%)',
            }}
          />
        </div>
      )}

      <main className={`relative mx-auto max-w-5xl px-4 pb-10 sm:px-6 ${event.coverPhotoUrl ? 'z-10 -mt-24 sm:-mt-32' : 'pt-6'}`}>
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
        <section className={GLASS_CARD}>
          <div className={`flex gap-4 sm:gap-5 ${event.posterUrl ? 'flex-col items-stretch sm:flex-row' : 'flex-col'}`}>
            {event.posterUrl && (
              <button
                type="button"
                onClick={() => setFlyerOpen(true)}
                aria-label={`View full flyer for ${event.title}`}
                className="group relative w-full shrink-0 cursor-pointer overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.03] text-left sm:w-40 md:w-44"
              >
                <img src={event.posterUrl} alt={`${event.title} poster`} className="aspect-[4/5] w-full object-cover" />
                <div className="absolute inset-0 bg-black/0 transition group-hover:bg-black/25" aria-hidden="true" />
                <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/60 px-2 py-1 text-[10px] font-medium text-white backdrop-blur-md">
                  <Maximize2 className="h-3 w-3" aria-hidden="true" />
                  View flyer
                </span>
              </button>
            )}

            <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <h1 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">{event.title}</h1>
                    {showPreview && !event.isPublished && <MicroTag className="border-white/10 bg-white/[0.04] text-zinc-400">Draft</MicroTag>}
                  </div>
                  <button
                    type="button"
                    onClick={copyLink}
                    aria-label={copied ? 'Link copied' : 'Copy event link'}
                    title={copied ? 'Copied' : 'Copy link'}
                    className="shrink-0 rounded-lg border border-white/[0.1] bg-white/[0.04] p-2 text-zinc-200 transition hover:border-white/[0.2] hover:bg-white/[0.07]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                  </button>
                </div>

                <div className="mt-2 space-y-1.5 text-xs text-zinc-400 sm:text-sm">
                  {startLabel && (
                    <p className="flex items-center gap-2 tabular-nums">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-zinc-500" aria-hidden="true" />
                      <span>
                        {startLabel}
                        {endLabel && <span className="text-zinc-500"> – {endLabel}</span>}
                      </span>
                    </p>
                  )}
                  {event.showLocation && (event.venueName || event.venueAddress) && (
                    <p className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-500" aria-hidden="true" />
                      <span className="min-w-0 truncate">
                        {event.venueName && <span className="font-semibold text-zinc-200">{event.venueName}</span>}
                        {event.venueName && shortAddress(event.venueAddress, event.venueName) && <span className="text-zinc-500"> · </span>}
                        <span>{shortAddress(event.venueAddress, event.venueName)}</span>
                      </span>
                    </p>
                  )}
                  {websiteHref && (
                    <a href={websiteHref} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs text-violet-300 hover:text-violet-200">
                      Event website <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>

              {(event.organizerLogoUrl || event.venueLogoUrl || socialItems.length > 0) && (
                <div className="mt-auto flex flex-wrap items-end justify-between gap-3 border-t border-white/[0.07] pt-3">
                  <div className="flex flex-wrap items-center gap-6">
                    {event.organizerLogoUrl && (
                      <LogoTile label="Hosted by" src={event.organizerLogoUrl} alt="Organizer logo" invert={event.organizerLogoInvert} scale={event.organizerLogoScale} />
                    )}
                    {event.organizerLogoUrl && event.venueLogoUrl && <span aria-hidden="true" className="h-8 w-px bg-white/10" />}
                    {event.venueLogoUrl && (
                      <LogoTile label="Venue" src={event.venueLogoUrl} alt="Venue logo" invert={event.venueLogoInvert} scale={event.venueLogoScale} large />
                    )}
                  </div>
                  {socialItems.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      {socialItems.map((item) => (
                        <a
                          key={item.key}
                          href={item.href}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={item.label}
                          title={item.label}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] transition hover:border-white/20 hover:bg-white/[0.1]"
                        >
                          <SocialPlatformIcon platform={item.key} className="h-4 w-4 fill-current text-white" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {event.galleryUrls.length > 0 && (
          <section className={GLASS_CARD}>
            <h2 className={SECTION_LABEL}>Gallery</h2>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {event.galleryUrls.map((url, index) => (
                <button key={url} type="button" onClick={() => setLightboxIndex(index)} className="overflow-hidden rounded-lg border border-white/[0.08]">
                  <img src={url} alt={`${event.title} gallery image ${index + 1}`} loading="lazy" className="aspect-square w-full object-cover transition duration-300 hover:scale-[1.04]" />
                </button>
              ))}
            </div>
          </section>
        )}

        {lineup.length > 0 && (
          <section className={GLASS_CARD}>
            <h2 className={SECTION_LABEL}>Lineup &amp; Crew</h2>
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
              {lineup.map((card) => {
                const roleLabel = ROLE_SHORT[card.role] ?? card.role
                const setTime = card.setStart && card.setEnd ? `${card.setStart}–${card.setEnd}` : card.setStart
                const details = [setTime, card.stage].filter(Boolean).join(' • ')
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setSelectedArtist(card)}
                    aria-label={`View ${card.stageName} profile`}
                    className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.03] text-left transition duration-200 hover:-translate-y-0.5 hover:border-white/[0.18] focus-visible:ring-1 focus-visible:ring-white/40 focus-visible:outline-none"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-white/[0.04]">
                      {card.photoUrl ? (
                        <img src={card.photoUrl} alt="" loading="lazy" className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-[1.03]" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-3xl font-semibold text-zinc-600">
                          {card.stageName?.[0]?.toUpperCase() ?? '?'}
                        </div>
                      )}
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                      <MicroTag className="absolute top-2 left-2">{roleLabel}</MicroTag>
                      <span className="absolute top-2 right-2 flex items-center gap-1.5 text-xs text-zinc-300">
                        {card.confirmation === 'Confirmed' && (
                          <span aria-hidden="true" className="h-[5px] w-[5px] rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]" />
                        )}
                        <span aria-hidden="true">↗</span>
                      </span>
                    </div>
                    <div className="space-y-0.5 p-3">
                      <p className="text-sm font-semibold text-white">{card.stageName}</p>
                      {card.genre && <p className="text-xs text-zinc-400">{card.genre}</p>}
                      {details && <p className="text-[11px] tabular-nums text-zinc-500">{details}</p>}
                    </div>
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {mapSrc && (
          <section className={GLASS_CARD}>
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-[10px] font-medium tracking-[0.18em] text-zinc-500 uppercase">Location</h2>
                {event.venueName && <p className="truncate text-sm text-white">{event.venueName}</p>}
                {event.venueAddress && <p className="truncate text-xs text-zinc-400">{event.venueAddress}</p>}
              </div>
              <a
                href={`https://www.openstreetmap.org/?mlat=${event.venueLat}&mlon=${event.venueLng}#map=16/${event.venueLat}/${event.venueLng}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-1 text-xs text-violet-300 hover:text-violet-200"
              >
                Open in Maps <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
            <div className="h-44 overflow-hidden rounded-lg border border-white/[0.08]">
              <iframe title="Venue map" src={mapSrc} className="h-full w-full" style={{ filter: DARK_MAP_FILTER }} loading="lazy" />
            </div>
          </section>
        )}
        </div>

        <div className="order-first min-w-0 lg:order-none">
          <div className="space-y-4 lg:sticky lg:top-6">
            <PublicTicketCard
              startLabel={startLabel}
              tiers={visibleTiers}
              soldCounts={soldCounts}
              now={now}
              quantities={quantities}
              maxFor={maxFor}
              onQuantity={setQuantity}
              lines={lines}
              quote={quote}
              quoteError={quoteError}
              promo={promo}
              onTogglePromo={() => setPromo((current) => ({ ...current, open: !current.open }))}
              onPromoInput={(value) => setPromo((current) => ({ ...current, input: value, error: '' }))}
              onApplyPromo={applyPromo}
              onRemovePromo={() => setPromo(EMPTY_PROMO)}
              onCheckout={() => setCheckoutOpen(true)}
            />

            {(event.descriptionHtml || event.ageRestriction || sponsors.length > 0) && (
              <div className="space-y-4 rounded-2xl border border-white/[0.09] bg-white/[0.03] p-4 shadow-[0_20px_60px_rgba(0,0,0,0.55)] backdrop-blur-2xl">
                {event.descriptionHtml && (
                  <div>
                    <h2 className={SECTION_LABEL}>About the event</h2>
                    <div
                      className="prose prose-invert prose-sm max-w-none text-sm leading-relaxed text-zinc-300 [&_a]:text-violet-300"
                      dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(event.descriptionHtml) }}
                    />
                  </div>
                )}

                {event.ageRestriction && (
                  <div className={`flex items-center justify-between gap-3 ${event.descriptionHtml ? 'border-t border-white/[0.06] pt-4' : ''}`}>
                    <span className="flex items-center gap-2 text-xs text-zinc-400">
                      <ShieldCheck className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                      Age Restriction
                    </span>
                    <MicroTag className="border-white/15 bg-white/[0.06] text-zinc-200">{event.ageRestriction}</MicroTag>
                  </div>
                )}

                {sponsors.length > 0 && (
                  <div className="border-t border-white/[0.06] pt-4">
                    <h2 className={SECTION_LABEL}>Sponsors</h2>
                    <div className="grid grid-cols-3 gap-2">
                      {sponsors.map((sponsor) => {
                        const tile = (
                          <div className="flex h-12 items-center justify-center rounded-lg border border-white/[0.06] bg-white/[0.025] px-2.5">
                            {sponsor.logo_url ? (
                              <img src={sponsor.logo_url} alt={sponsor.name || 'Sponsor'} className={`max-h-7 max-w-full object-contain opacity-85 transition hover:opacity-100 ${sponsor.invert ? 'brightness-0 invert' : ''}`} />
                            ) : (
                              <span className="truncate text-xs text-zinc-300">{sponsor.name}</span>
                            )}
                          </div>
                        )
                        const href = safeHref(sponsor.website_url)
                        return href ? (
                          <a key={sponsor.id} href={href} target="_blank" rel="noreferrer" aria-label={sponsor.name || 'Sponsor website'} className="block">
                            {tile}
                          </a>
                        ) : (
                          <div key={sponsor.id}>{tile}</div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        </div>
      </main>

      {selectedArtist && <ArtistModal artist={selectedArtist} onClose={() => setSelectedArtist(null)} />}

      {flyerOpen && event.posterUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${event.title} full flyer`}
          onClick={() => setFlyerOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xl"
        >
          <div className="flex flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
            <img
              src={event.posterUrl}
              alt={`${event.title} full flyer`}
              className="max-h-[88vh] max-w-[92vw] w-auto h-auto rounded-xl border border-white/10 object-contain shadow-2xl"
            />
            <a href={event.posterUrl} target="_blank" rel="noreferrer" className="text-xs text-zinc-300 underline-offset-4 hover:text-white hover:underline">
              Open full image
            </a>
          </div>
          <button
            type="button"
            aria-label="Close flyer"
            onClick={() => setFlyerOpen(false)}
            className="absolute top-4 right-4 rounded-full border border-white/15 bg-black/60 p-2 text-white hover:bg-black/85"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {lightboxIndex != null && event.galleryUrls[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Gallery image"
          onClick={() => setLightboxIndex(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <img
            src={event.galleryUrls[lightboxIndex]}
            alt={`${event.title} gallery image ${lightboxIndex + 1}`}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-full rounded-xl object-contain"
          />
          <button
            type="button"
            aria-label="Close gallery"
            onClick={() => setLightboxIndex(null)}
            className="absolute top-4 right-4 rounded-full border border-white/15 bg-black/60 p-2 text-white hover:bg-black/85"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {totalQuantity > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.08] bg-black/70 px-4 py-4 backdrop-blur-xl lg:hidden">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">

            <div className="flex items-center gap-2 text-sm text-zinc-300 tabular-nums">
              <Ticket className="h-4 w-4 text-zinc-500" aria-hidden="true" />
              {totalQuantity} {totalQuantity === 1 ? 'ticket' : 'tickets'} · <span className="font-semibold text-white">{formatCents(quote?.totalCents ?? totalCents)}</span>
            </div>
            <button type="button" onClick={() => setCheckoutOpen(true)} disabled={!quote} className={BTN_PRIMARY}>
              Checkout
            </button>
          </div>
        </div>
      )}

      {checkoutOpen && (
        <PublicCheckout
          event={event}
          lines={lines}
          quote={quote}
          promoCode={promo.applied}
          ref={ref}
          preview={showPreview}
          onClose={() => setCheckoutOpen(false)}
          onPurchased={refreshSoldCounts}
        />
      )}
    </div>
  )
}

function ArtistModal({ artist, onClose }) {
  const setTime = artist.setStart && artist.setEnd ? `${artist.setStart}–${artist.setEnd}` : artist.setStart
  const details = [artist.genre, setTime, artist.stage].filter(Boolean).join(' • ')
  const links = artist.socialLinks.map((link) => ({ label: link.platform || 'Link', href: safeHref(link.url) })).filter((link) => link.href)
  const instagramHref =
    safeHref(artist.instagramUrl) ??
    artist.socialLinks.map((link) => (link.platform === 'instagram' || /instagram\.com/i.test(link.url ?? '') ? safeHref(link.url) : null)).find(Boolean) ??
    null

  return (
    <div role="dialog" aria-modal="true" aria-label={`${artist.stageName} profile`} onClick={onClose} className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-[#0C0C10]/95 shadow-[0_24px_80px_rgba(0,0,0,0.6)] backdrop-blur-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close profile"
          className="absolute top-3 right-3 z-10 rounded-full border border-white/15 bg-black/60 p-1.5 text-white hover:bg-black/85"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
        {artist.photoUrl ? (
          <img src={artist.photoUrl} alt={artist.stageName} className="aspect-[4/3] w-full object-cover object-top" />
        ) : (
          <div className="flex aspect-[4/3] w-full items-center justify-center bg-white/[0.04] text-5xl font-semibold text-zinc-600">
            {artist.stageName?.[0]?.toUpperCase() ?? '?'}
          </div>
        )}
        <div className="space-y-4 p-5">
          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-white">{artist.stageName}</h2>
            <div className="flex flex-wrap items-center gap-2">
              <RoleTag role={artist.role} />
              <ConfirmTag confirmation={artist.confirmation} />
            </div>
            {details && <p className="text-sm tabular-nums text-zinc-400">{details}</p>}
          </div>
          {artist.linkedBio && <p className="text-sm leading-relaxed whitespace-pre-line text-zinc-300">{artist.linkedBio}</p>}
          {links.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {links.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-zinc-300 hover:border-white/20 hover:text-white"
                >
                  {link.label} <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              ))}
            </div>
          )}
          {instagramHref && (
            <a
              href={instagramHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-gradient-to-r from-[#833AB4]/30 via-[#E1306C]/25 to-[#FCB045]/25 px-4 py-2.5 text-sm font-semibold text-white transition hover:border-white/30"
            >
              <SocialPlatformIcon platform="instagram" className="h-4 w-4 text-white" />
              Open Instagram
            </a>
          )}
          {artist.linkedUsername && (
            <a href={`/card/${artist.linkedUsername}`} target="_blank" rel="noreferrer" className={`${BTN_PRIMARY} flex w-full items-center justify-center gap-1`}>
              View BYOM Profile <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </div>
  )
}

