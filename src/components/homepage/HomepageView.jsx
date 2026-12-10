import { Link } from 'react-router-dom'
import { useState } from 'react'
import { ArrowRight, BadgeCheck, CalendarDays, Camera, CircleDollarSign, Network } from 'lucide-react'
import { useAppConfig } from '../../context/AppConfigContext'
import HomepageHero from './HomepageHero'
import HomepageLink, { ACCENT_BUTTON_PROPS } from './HomepageLink'
import { homepageThemeStyle, normalizeHomepage } from '../../lib/homepageSettings'

const FEATURE_ICONS = [BadgeCheck, CalendarDays, CircleDollarSign, Camera, Network, BadgeCheck]
const FEATURE_SPANS = [
  'lg:col-span-2',
  'lg:col-span-1',
  'lg:col-span-1',
  'lg:col-span-2',
  'sm:col-span-2 lg:col-span-2',
  'sm:col-span-2 lg:col-span-2',
]

const HEADER_BUTTON_CLASS = {
  outline: 'inline-flex items-center rounded-full border border-white/10 px-3 py-2 text-xs text-[var(--hp-text)] transition hover:bg-white/5 sm:px-4',
  text: 'inline-flex items-center rounded-full px-3 py-2 text-xs text-[var(--hp-muted)] transition hover:bg-white/5 hover:text-[var(--hp-text)] sm:px-4',
  solid: 'inline-flex items-center rounded-full px-3.5 py-2.5 text-xs font-semibold transition hover:opacity-90 sm:px-5',
}

const HEADER_BUTTON_SOLID_STYLE = { backgroundColor: 'var(--hp-accent)', color: 'var(--hp-accent-text)' }

const EYEBROW = 'text-[10px] font-medium tracking-[0.2em] text-[var(--hp-muted)] uppercase'

const FEATURE_SCRIM_STYLE = { background: 'linear-gradient(to bottom, rgba(9,9,11,0.82), rgba(9,9,11,0.7) 50%, rgba(9,9,11,0.92))' }

// Cards with a preview image reveal it on hover, or on tap for touch screens. Cards without one render without the reveal layers.
function FeatureCard({ card, index, Icon, span, openAuth }) {
  const [previewOpen, setPreviewOpen] = useState(false)
  const hasPreview = Boolean(card.previewImageUrl)
  const revealed = hasPreview && previewOpen
  const togglePreview = () => hasPreview && setPreviewOpen((open) => !open)

  return <article
    id={index === 5 ? 'talent-card' : undefined}
    style={{ animationDelay: `${index * 70}ms` }}
    onClick={(event) => { if (!event.target.closest('a, button')) togglePreview() }}
    className={`animate-fade-up scroll-mt-24 group relative overflow-hidden rounded-2xl border border-[var(--hp-border)] bg-[var(--hp-card)] p-6 transition duration-300 hover:-translate-y-1 hover:border-white/20 ${span} ${hasPreview ? 'cursor-pointer' : ''}`}
  >
    {hasPreview && <>
      <img
        src={card.previewImageUrl}
        alt=""
        aria-hidden="true"
        loading="lazy"
        className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-top transition duration-300 ease-out ${revealed ? 'scale-100 opacity-100' : 'scale-[1.04] opacity-0 group-hover:scale-100 group-hover:opacity-100'}`}
      />
      <div aria-hidden="true" style={FEATURE_SCRIM_STYLE} className={`pointer-events-none absolute inset-0 transition duration-300 ease-out ${revealed ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`} />
    </>}
    <div className="relative z-10">
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]"><Icon className="h-4 w-4 text-[var(--hp-text)]" /></span>
      {card.eyebrow && <p className={`${EYEBROW} mt-5`}>{card.eyebrow}</p>}
      <h3 className={`${card.eyebrow ? 'mt-2' : 'mt-5'} text-sm font-semibold text-[var(--hp-text)]`}>{card.title}</h3>
      <p className="mt-2 text-sm leading-6 text-[var(--hp-muted)]">{card.text}</p>
      {card.linkText && card.linkHref && <HomepageLink href={card.linkHref} onOpenAuth={openAuth} className="mt-5 inline-flex items-center gap-2 text-xs font-medium text-[var(--hp-text)] hover:opacity-80">{card.linkText} <ArrowRight className="h-3.5 w-3.5" /></HomepageLink>}
    </div>
    {hasPreview && <button
      type="button"
      aria-pressed={previewOpen}
      onClick={(event) => { event.stopPropagation(); togglePreview() }}
      className="absolute right-4 top-4 z-20 rounded-full border border-white/15 bg-black/40 px-2.5 py-1 text-[10px] font-medium text-zinc-200 backdrop-blur transition hover:bg-white/10"
    >{previewOpen ? 'Hide preview' : 'Preview'}</button>}
  </article>
}

// Uploaded homepage logo when set, otherwise the logo synced from App Studio.
function HomepageLogo({ url, height }) {
  const { logoSrc, siteName } = useAppConfig()
  return <img src={url || logoSrc} alt={siteName} style={{ height, width: 'auto' }} className="max-w-full object-contain" />
}

export default function HomepageView({ settings, onOpenAuth, sticky = true }) {
  const page = normalizeHomepage(settings)
  const { headerConfig: header, featuresSection: features, setupSection: setup, footerConfig: footer, bottomCtaSection: cta } = page
  const centered = page.footerCenterLogo
  const openAuth = (mode) => onOpenAuth?.(mode)

  return <div style={homepageThemeStyle(page)} className="min-h-screen overflow-hidden bg-[#09090b] text-[var(--hp-text)]">
    <header data-section="header" className={`${sticky ? 'sticky top-0 z-40' : 'relative z-30'} border-b border-white/[0.08] bg-[#09090B]/70 backdrop-blur-xl`}>
      <nav aria-label="Main navigation" className="flex h-16 items-center justify-between gap-5 px-6 lg:px-10">
        <Link to="/" aria-label="BYOM home" className="flex shrink-0 items-center gap-3">
          <HomepageLogo url={page.homepageLogoUrl} height={page.headerLogoHeight} />
          {page.showHeaderWordmark && <span className="font-display text-xs font-semibold tracking-wide sm:text-sm">B.Y.O.M</span>}
        </Link>
        <div className="hidden items-center gap-8 text-xs text-[var(--hp-muted)] md:flex">
          {header.navLinks.map((link, index) => <HomepageLink key={index} href={link.href} onOpenAuth={onOpenAuth} className="transition hover:text-[var(--hp-text)]">{link.label}</HomepageLink>)}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {header.ctaButtons.map((button, index) => <HomepageLink
            key={index}
            href={button.href}
            onOpenAuth={openAuth}
            aria-label={button.label}
            style={button.style === 'solid' ? HEADER_BUTTON_SOLID_STYLE : undefined}
            className={HEADER_BUTTON_CLASS[button.style] ?? HEADER_BUTTON_CLASS.text}
          >{button.label}</HomepageLink>)}
        </div>
      </nav>
    </header>

    <HomepageHero settings={page} onOpenAuth={openAuth} />

    <section id="features" data-section="features" className="relative z-10 scroll-mt-24 mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="max-w-xl">
        <p className={EYEBROW}>{features.eyebrow}</p>
        <h2 className="mt-4 font-display text-2xl font-semibold text-[var(--hp-text)] sm:text-3xl">{features.title}</h2>
        <p className="mt-4 text-sm leading-6 text-[var(--hp-muted)]">{features.subtitle}</p>
      </div>
      <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        {features.cards.map((card, index) => <FeatureCard
          key={index}
          card={card}
          index={index}
          Icon={FEATURE_ICONS[index] ?? BadgeCheck}
          span={FEATURE_SPANS[index] ?? 'lg:col-span-1'}
          openAuth={openAuth}
        />)}
      </div>
    </section>

    <section id="how-it-works" data-section="setup" className="scroll-mt-24 border-y border-white/[0.06] bg-[#0d0d0f]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 md:grid-cols-2 md:items-center lg:px-8 lg:py-24">
        <div>
          <p className={EYEBROW}>{setup.eyebrow}</p>
          <h2 className="mt-4 font-display text-2xl font-semibold text-[var(--hp-text)] sm:text-3xl">{setup.title}</h2>
          <p className="mt-4 max-w-lg text-sm leading-6 text-[var(--hp-muted)]">{setup.text}</p>
          {setup.ctaText && <HomepageLink href={setup.ctaLink} onOpenAuth={openAuth} {...ACCENT_BUTTON_PROPS} className={`${ACCENT_BUTTON_PROPS.className} mt-7 rounded-full`}>{setup.ctaText} <ArrowRight className="h-4 w-4" /></HomepageLink>}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {setup.steps.map((step, index) => <div key={index} className="rounded-2xl border border-[var(--hp-border)] bg-[var(--hp-card)] p-5">
            <p className="font-display text-xs text-[var(--hp-muted)]">{step.label}</p>
            <p className="mt-8 text-sm font-medium text-[var(--hp-text)]">{step.title}</p>
            {step.text && <p className="mt-2 text-xs leading-5 text-[var(--hp-muted)]">{step.text}</p>}
          </div>)}
        </div>
      </div>
    </section>

    <section id="auth" data-section="cta" className="scroll-mt-24 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-6 rounded-3xl border border-[var(--hp-border)] bg-[var(--hp-card)] p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
        <div>
          {cta.eyebrow && <p className={EYEBROW}>{cta.eyebrow}</p>}
          {cta.title && <h2 className="mt-3 font-display text-xl font-semibold text-[var(--hp-text)]">{cta.title}</h2>}
          {cta.text && <p className="mt-2 text-sm text-[var(--hp-muted)]">{cta.text}</p>}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {cta.secondaryText && <HomepageLink href={cta.secondaryLink} onOpenAuth={openAuth} className="rounded-full border border-white/15 px-5 py-2.5 text-sm text-[var(--hp-text)] hover:bg-white/5">{cta.secondaryText}</HomepageLink>}
          {cta.primaryText && <HomepageLink href={cta.primaryLink} onOpenAuth={openAuth} {...ACCENT_BUTTON_PROPS} className={`${ACCENT_BUTTON_PROPS.className} rounded-full`}>{cta.primaryText} <ArrowRight className="h-4 w-4" /></HomepageLink>}
        </div>
      </div>
    </section>

    <footer data-section="footer" className="border-t border-white/[0.08] bg-[#09090B]">
      <div className={`mx-auto max-w-7xl px-6 py-9 lg:px-10 ${centered ? 'text-center' : ''}`}>
        <div className={centered ? 'flex flex-col items-center gap-6 border-b border-white/[0.08] pb-7' : 'flex flex-col gap-6 border-b border-white/[0.08] pb-7 md:flex-row md:items-center md:justify-between'}>
          <Link to="/" aria-label="BYOM home" className={`flex items-center gap-3 ${centered ? 'flex-col' : ''}`}>
            <HomepageLogo url={page.homepageLogoUrl} height={34} />
            <span className="text-sm text-[var(--hp-muted)]">{footer.tagline}</span>
          </Link>
          <nav aria-label="Footer navigation" className={`flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-[var(--hp-muted)] ${centered ? 'justify-center' : ''}`}>
            {footer.navLinks.map((link, index) => <HomepageLink key={index} href={link.href} onOpenAuth={openAuth} className="transition hover:text-[var(--hp-text)]">{link.label}</HomepageLink>)}
          </nav>
        </div>
        {footer.description && <p className={`mt-6 max-w-xl text-xs leading-5 text-[var(--hp-muted)] ${centered ? 'mx-auto' : ''}`}>{footer.description}</p>}
        <div className={centered ? 'flex flex-col items-center gap-3 pt-5 text-[11px] text-zinc-500' : 'flex flex-col gap-3 pt-5 text-[11px] text-zinc-500 sm:flex-row sm:items-center sm:justify-between'}>
          <p>{footer.copyright}</p>
          <nav aria-label="Legal links" className={`flex flex-wrap items-center gap-5 ${centered ? 'justify-center' : ''}`}>
            {footer.socialLinks.filter((link) => link.href).map((link, index) => <HomepageLink key={`social-${index}`} href={link.href} onOpenAuth={openAuth} className="transition hover:text-[var(--hp-text)]">{link.label}</HomepageLink>)}
            {footer.legalLinks.map((link, index) => <HomepageLink key={`legal-${index}`} href={link.href} onOpenAuth={openAuth} className="transition hover:text-zinc-300">{link.label}</HomepageLink>)}
          </nav>
        </div>
      </div>
    </footer>
  </div>
}
