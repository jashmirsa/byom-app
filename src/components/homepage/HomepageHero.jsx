import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownRight, ArrowRight, Camera, Compass, Mic2, Music2, Network } from 'lucide-react'
import { BUTTON_PRIMARY } from '../../lib/classes'
import { gradientBackground, normalizeHomepage } from '../../lib/homepageSettings'

function DashboardPreview({ showcase }) {
  return <div className="relative mx-auto w-full max-w-xl animate-float md:ml-auto">
    <div className="absolute -inset-12 rounded-full bg-white/[0.045] blur-3xl" />
    <div className="relative rotate-[-2deg] rounded-[1.75rem] border border-white/10 bg-[#111113]/95 p-4 shadow-2xl shadow-black/60 transition duration-500 hover:rotate-0 sm:p-5">
      <div className="flex items-center justify-between border-b border-white/10 pb-4"><div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-white" /><span className="text-xs font-medium text-zinc-300">Your dashboard</span></div><span className="text-[10px] uppercase tracking-widest text-zinc-500">Overview</span></div>
      <div className="mt-4 grid grid-cols-[1.25fr_0.75fr] gap-3">
        <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4"><div className="flex items-center justify-between gap-2"><p className="text-[10px] uppercase tracking-widest text-zinc-500">Upcoming gig</p>{showcase.showcaseGigStatus && <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-semibold tracking-widest text-white">{showcase.showcaseGigStatus}</span>}</div><div className="mt-4 flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5"><Music2 className="h-4 w-4 text-white" /></div><div><p className="text-sm font-medium text-white">{showcase.showcaseGigTitle}</p><p className="mt-1 text-[11px] text-zinc-500">{showcase.showcaseGigSubtitle}</p></div></div><div className="mt-4 h-1 rounded-full bg-white/10"><div className="h-1 w-2/3 rounded-full bg-white/60" /></div></div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4"><p className="text-[10px] uppercase tracking-widest text-zinc-500">Revenue</p><p className="mt-4 font-display text-xl font-semibold text-white">{showcase.showcaseRevenue}</p><p className="mt-1 text-[11px] text-zinc-500">ZAR · this month</p><div className="mt-4 flex h-6 items-end gap-1">{[35, 55, 40, 75, 58, 95, 70].map((height, index) => <span key={index} style={{ height: `${height}%` }} className="flex-1 rounded-sm bg-white/30" />)}</div></div>
      </div>
      <div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.035] p-3"><div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black"><Mic2 className="h-4 w-4 text-white" /></div><div className="min-w-0 flex-1"><p className="text-[10px] uppercase tracking-widest text-zinc-500">Live talent card</p><p className="mt-1 truncate text-sm font-medium text-white">{showcase.showcaseTalentTitle}</p></div><Link to="/card/byom" aria-label="Explore the official BYOM card" className="rounded-full border border-white/15 p-2 text-zinc-300 hover:bg-white/10"><ArrowRight className="h-4 w-4" /></Link></div>
    </div>
    <div className="absolute -bottom-7 -left-3 hidden w-56 rotate-[4deg] rounded-2xl border border-white/10 bg-[#18181b]/95 p-3 shadow-xl sm:block"><div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10"><Compass className="h-4 w-4 text-white" /></span><div><p className="text-[10px] text-zinc-500">Official profile</p><p className="text-xs font-medium text-white">What is BYOM?</p></div></div></div>
  </div>
}

// Internal paths use the router; anything else opens as a plain link.
function ActionLink({ to, className, children }) {
  if (to.startsWith('/')) return <Link to={to} className={className}>{children}</Link>
  return <a href={to} target="_blank" rel="noreferrer" className={className}>{children}</a>
}

export default function HomepageHero({ settings, onPrimaryAction }) {
  const hero = normalizeHomepage(settings)
  const [headline, ...headlineRest] = hero.heroTitle.split('\n')
  const primaryClass = `${BUTTON_PRIMARY} rounded-full px-6`

  return <section className="landing-grid relative isolate overflow-hidden border-b border-white/[0.06]">
    <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_20%_20%,rgba(255,255,255,0.07),transparent_36%),radial-gradient(ellipse_at_85%_50%,rgba(255,255,255,0.045),transparent_34%)]" />
    {hero.heroVideoUrl && (
      <video key={hero.heroVideoUrl} src={hero.heroVideoUrl} autoPlay muted loop playsInline aria-hidden="true" style={{ opacity: hero.heroVideoOpacity / 100 }} className="pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover" />
    )}
    <div aria-hidden="true" style={{ background: gradientBackground(hero) }} className="pointer-events-none absolute inset-0 -z-10" />

    {hero.promoBannerEnabled && (hero.promoText || hero.promoBadge) && (
      <div className="relative z-10 flex justify-center px-4 pt-6 sm:px-6">
        <div
          role="region"
          aria-label="Promotion"
          style={{ boxShadow: `0 0 28px ${hero.promoAccentColor}30` }}
          className="flex w-full max-w-3xl flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-full border border-white/[0.12] bg-white/[0.06] px-3 py-2 text-center backdrop-blur-xl sm:flex-nowrap sm:px-4"
        >
          {hero.promoBadge && <span style={{ backgroundColor: hero.promoAccentColor }} className="shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-widest text-black">{hero.promoBadge}</span>}
          <p className="min-w-0 text-xs text-zinc-100 sm:truncate sm:text-sm">{hero.promoText}</p>
          {hero.promoCtaText && hero.promoCtaUrl && (
            <ActionLink to={hero.promoCtaUrl} className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-white transition hover:bg-white/20">
              {hero.promoCtaText} <span aria-hidden="true">→</span>
            </ActionLink>
          )}
        </div>
      </div>
    )}

    <div className="mx-auto grid min-h-[680px] max-w-7xl items-center gap-14 px-4 py-20 sm:px-6 md:py-28 lg:grid-cols-[0.95fr_1.05fr] lg:px-8">
      <div className="animate-fade-up">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px] font-medium tracking-[0.2em] text-zinc-300"><span className="h-1.5 w-1.5 rounded-full bg-white" /> ARTIST &amp; CREATOR HUB</span>
        <h1 className="mt-7 max-w-2xl font-display text-4xl leading-[1.18] font-semibold tracking-tight text-white sm:text-5xl lg:text-6xl">
          {headline}
          {headlineRest.length > 0 && <Fragment><br /><span className="text-zinc-400">{headlineRest.join(' ')}</span></Fragment>}
        </h1>
        <p className="mt-6 max-w-xl text-base leading-7 text-zinc-400 sm:text-lg">{hero.heroSubtitle}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          {hero.heroCtaLink
            ? <ActionLink to={hero.heroCtaLink} className={primaryClass}>{hero.heroCtaText} <ArrowRight className="h-4 w-4" /></ActionLink>
            : <button type="button" onClick={onPrimaryAction} className={primaryClass}>{hero.heroCtaText} <ArrowRight className="h-4 w-4" /></button>}
          {hero.heroSecondaryCtaLink && hero.heroSecondaryCtaText && (
            <ActionLink to={hero.heroSecondaryCtaLink} className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.03] px-5 py-3 text-sm font-medium text-zinc-200 transition hover:bg-white/[0.08]">{hero.heroSecondaryCtaText}</ActionLink>
          )}
        </div>
        <div className="mt-9 flex items-center gap-3 text-xs text-zinc-500"><span className="flex -space-x-2"><span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#09090b] bg-[#252529]"><Music2 className="h-3 w-3" /></span><span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#09090b] bg-[#303034]"><Camera className="h-3 w-3" /></span><span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#09090b] bg-[#3a3a3f]"><Network className="h-3 w-3" /></span></span><span>Built for the people behind the sound and the story.</span></div>
      </div>
      <DashboardPreview showcase={hero} />
    </div>
    <a href="#features" aria-label="Scroll to features" className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 text-zinc-600 transition hover:text-white md:block"><ArrowDownRight className="h-5 w-5" /></a>
  </section>
}
