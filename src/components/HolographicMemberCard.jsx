import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import VerifiedBadge from './VerifiedBadge'
import HeroHubCard from './HeroHubCard'
import { useAppConfig } from '../context/AppConfigContext'
import { ACCOUNT_TYPE_LABELS } from '../lib/accountLabels'

export default function HolographicMemberCard({ user, isDJ, isVerified }) {
  const { heroPromo } = useAppConfig()
  
  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Member'
  const location = user?.location || ''
  const profilePicture = user?.profilePicture || ''
  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  const roleLabel = isDJ ? ACCOUNT_TYPE_LABELS.dj : ACCOUNT_TYPE_LABELS.influencer
  const greeting = `Welcome back, ${displayName.split(' ')[0]}`

  const avatar = (sizeClass, initialsClass) => (
    <div className={`relative ${sizeClass}`}>
      {profilePicture ? (
        <img
          src={profilePicture}
          alt={displayName}
          className="relative z-10 h-full w-full rounded-full border-2 border-white/20 object-cover shadow-lg"
        />
      ) : (
        <div
          className={`relative z-10 flex h-full w-full items-center justify-center rounded-full border-2 border-white/20 bg-gradient-to-br from-accent/50 to-midnight-950 font-display font-bold text-white shadow-lg ${initialsClass}`}
        >
          {initials}
        </div>
      )}
      <div
        className="absolute inset-0 rounded-full blur-xl opacity-50"
        style={{
          background: 'radial-gradient(circle, rgb(var(--byom-accent-rgb) / 0.3) 0%, transparent 70%)',
        }}
      />
    </div>
  )

  return (
    <div className="mb-6">
      <article
          className="relative overflow-hidden rounded-3xl border border-white/10 bg-zinc-950/80 backdrop-blur-xl"
          style={{
            boxShadow: '0 20px 60px -20px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.08)',
          }}
        >
          {/* Chrome base, drifting ribbon and brushed grain */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
            <div
              className="absolute inset-0"
              style={{
                backgroundColor: '#08090D',
                backgroundImage: 'linear-gradient(135deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 40%, rgba(0,0,0,0.35) 100%)',
              }}
            />
            <div
              className="hero-chrome-ribbon absolute inset-0 mix-blend-screen"
              style={{
                backgroundImage:
                  'linear-gradient(125deg, transparent 15%, rgba(255,255,255,0.14) 32%, rgb(var(--byom-accent-rgb) / 0.24) 48%, rgba(168, 85, 247, 0.16) 62%, rgba(56, 189, 248, 0.16) 74%, transparent 88%)',
                backgroundSize: '240% 240%',
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                opacity: 0.08,
                backgroundImage:
                  'repeating-linear-gradient(45deg, rgba(255,255,255,0.8) 0px, rgba(255,255,255,0.8) 1px, transparent 1px, transparent 4px)',
              }}
            />
          </div>

          {/* Specular rim along the inner border */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-3xl border border-white/15"
            style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18)' }}
          />

          {/* Holographic foil shimmer */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              background: `linear-gradient(135deg, 
                rgb(var(--byom-accent-rgb) / 0.1) 0%, 
                rgba(139, 92, 246, 0.05) 50%, 
                rgba(16, 185, 129, 0.1) 100%)`,
            }}
          />

          {/* Watermark */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-6xl font-black text-white/5"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            B.Y.O.M
          </div>

          {/* Mobile layout: stacked card below 640px */}
          <div className="relative z-10 flex flex-col gap-4 p-5 sm:hidden">
            <div className="flex items-center gap-3">
              <div className="shrink-0">{avatar('h-16 w-16', 'text-xl')}</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <h2 className="font-display text-lg font-bold leading-tight break-words text-white">{displayName}</h2>
                  {isVerified && <VerifiedBadge className="h-4 w-4 shrink-0" />}
                </div>
                <p className="mt-1 truncate text-xs text-zinc-400">
                  Account type : <span className="font-medium text-zinc-200">{roleLabel}</span>
                  {location && <> • {location}</>}
                </p>
              </div>
            </div>

            <p className="w-full text-sm leading-relaxed text-zinc-400">Your talent card, bookings & revenue are live</p>

            <HeroHubCard promo={heroPromo} />

            <div className="flex justify-end">
              <Link
                to="/overview/card-snapshot"
                className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-accent/30 bg-accent/10 px-4 py-2.5 text-sm font-semibold text-accent transition-colors hover:border-accent/50 hover:bg-accent/15"
              >
                Open Card
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Desktop layout: unchanged row from 640px up */}
          <div className="relative z-10 hidden items-center gap-6 p-6 sm:flex md:p-8">
            <div className="shrink-0">{avatar('h-24 w-24 md:h-28 md:w-28', 'text-2xl')}</div>

            {/* Center content */}
            <div className="min-w-0 flex-1">
              {/* Greeting with verified badge */}
              <div className="flex items-center gap-2">
                <h2 className="font-display text-2xl font-bold text-white md:text-3xl truncate">
                  {greeting}
                </h2>
                {isVerified && <VerifiedBadge className="h-5 w-5 shrink-0" />}
              </div>

              {/* Account type and location */}
              <div className="mt-2 flex items-center gap-3 text-sm text-zinc-300">
                <span>
                  Account type : <span className="font-medium text-white">{roleLabel}</span>
                </span>
                {location && (
                  <>
                    <span className="text-zinc-500">•</span>
                    <span>{location}</span>
                  </>
                )}
              </div>

              {/* Status line */}
              <p className="mt-3 text-sm text-zinc-400">Your talent card, bookings & revenue are live</p>
            </div>

            {/* Right section - spotlight promo and Open Card button */}
            <div className="flex shrink-0 flex-col items-end gap-3 md:gap-4">
              <HeroHubCard promo={heroPromo} className="w-72" />

              {/* Open Card button */}
              <Link
                to="/overview/card-snapshot"
                className="mt-2 inline-flex items-center gap-2 rounded-xl border border-accent/30 bg-accent/10 px-4 py-2.5 text-sm font-semibold text-accent transition-colors hover:border-accent/50 hover:bg-accent/15"
              >
                Open Card
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
      </article>
    </div>
  )
}
