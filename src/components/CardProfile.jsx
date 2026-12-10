import VerifiedBadge from './VerifiedBadge'
import SocialPlatformIcon from './SocialPlatformIcon'
import { ACCOUNT_TYPES } from '../context/AccountContext'
import { BUTTON_GHOST } from '../lib/classes'
import { DEFAULT_CARD_VISIBILITY, SOCIAL_LINK_FIELDS } from '../lib/brandKit'
import { toHref } from '../lib/media'
import { ACCOUNT_TYPE_LABELS } from '../lib/accountLabels'
import { Link } from 'react-router-dom'

function Avatar({ src, initials }) {
  if (src) return <img src={src} alt="" className="h-20 w-20 rounded-full object-cover ring-4 ring-[#09090B] sm:h-24 sm:w-24" />
  return (
    <div className="flex h-20 w-20 items-center justify-center rounded-full border border-white/20 bg-zinc-900/80 font-display text-2xl font-semibold text-white ring-4 ring-[#09090B] sm:h-24 sm:w-24">
      {initials}
    </div>
  )
}

// Shared card body for /card/:username and the admin Card Inspector. Renders only from the owner's own record.
export default function CardProfile({ owner, upcomingCount, featuredMixes, roleLabel: roleOverride, hasPressLink = false }) {
  const { brandKit } = owner
  const cardVisibility = { ...DEFAULT_CARD_VISIBILITY, ...owner.cardVisibility }
  const isDJ = owner.accountType === ACCOUNT_TYPES.DJ
  const initials = brandKit.displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
  const socialLinks = SOCIAL_LINK_FIELDS.filter((field) => brandKit.links[field.key])
  const roleLabel = roleOverride ?? (isDJ ? ACCOUNT_TYPE_LABELS.dj : ACCOUNT_TYPE_LABELS.influencer)
  const locationLine = [roleLabel, brandKit.location].filter(Boolean).join(' · ')

  return (
    <section className="glass overflow-hidden rounded-3xl">
      {brandKit.coverPhoto ? (
        <img src={brandKit.coverPhoto} alt="" className="aspect-[16/5] w-full object-cover" />
      ) : (
        <div className="aspect-[16/5] w-full bg-gradient-to-br from-zinc-700/60 via-zinc-900 to-black" aria-hidden="true" />
      )}
      <div className="flex min-w-0 flex-col gap-6 px-5 pb-6 sm:px-6 md:px-8 md:pb-8">
        <div className="-mt-10 w-fit sm:-mt-12">
          <Avatar src={brandKit.profilePicture} initials={initials} />
        </div>
        <div className="min-w-0 pt-3">
            <h1 className="flex min-w-0 items-center gap-2 text-2xl font-semibold text-white md:text-3xl">
              <span className="truncate">{brandKit.displayName}</span>
              {owner.isVerified && (
                <VerifiedBadge className="h-5 w-5 shrink-0" label={`${brandKit.displayName} is verified`} />
              )}
            </h1>
            <p className="mt-1 text-sm text-zinc-300">{locationLine}</p>
            {brandKit.tagline && <p className="mt-1 text-sm text-zinc-400">{brandKit.tagline}</p>}
          </div>

        {brandKit.logo && (
          <img src={brandKit.logo} alt={`${brandKit.displayName} logo`} className="h-12 w-auto self-start bg-transparent object-contain" />
        )}

        {brandKit.bio && <p className="text-sm leading-relaxed text-zinc-400">{brandKit.bio}</p>}

        {cardVisibility.upcomingGigs && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-xs text-zinc-400">Upcoming gigs</p>
              <p className="mt-2 font-display text-2xl font-semibold text-white">{upcomingCount}</p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
            <Link to="/card/byom" className={BUTTON_GHOST}>What is BYOM?</Link>
            {cardVisibility.pressKit && hasPressLink && brandKit.username && (
              <Link to={`/epk/${encodeURIComponent(brandKit.username)}`} className={BUTTON_GHOST}>
                Press kit
              </Link>
            )}
            {cardVisibility.socialLinks &&
              socialLinks.map((field) => (
                <a
                  key={field.key}
                  href={toHref(brandKit.links[field.key])}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-200 transition hover:bg-white/[0.08]"
                >
                  <SocialPlatformIcon platform={field.key} className="h-3.5 w-3.5 text-white" />
                  {field.label}
                </a>
              ))}
        </div>

        {isDJ && cardVisibility.featuredMixes && featuredMixes.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-xs tracking-wide text-zinc-400 uppercase">Featured mixes</p>
            {featuredMixes.map((mix) => (
              <a
                key={mix.youtubeUrl}
                href={mix.youtubeUrl}
                target="_blank"
                rel="noreferrer"
                className="truncate text-sm text-zinc-200 hover:text-white"
              >
                {mix.title}
              </a>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
