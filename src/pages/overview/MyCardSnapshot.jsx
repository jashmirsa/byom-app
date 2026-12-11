import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Download, Loader2, Pencil } from 'lucide-react'
import { Link } from 'react-router-dom'
import GlassCard from '../../components/GlassCard'
import PageHeader from '../../components/PageHeader'
import ProgressRing from '../../components/ProgressRing'
import SocialPlatformIcon from '../../components/SocialPlatformIcon'
import { useAccount } from '../../context/AccountContext'
import { useToast } from '../../context/ToastContext'
import VerifiedBadge from '../../components/VerifiedBadge'
import { SOCIAL_LINK_FIELDS } from '../../lib/brandKit'
import { BUTTON_GHOST } from '../../lib/classes'
import { copyText } from '../../lib/clipboard'
import { builderLink } from '../../lib/profileBuilder'
import { toHref } from '../../lib/media'
import { exportCardAsImage } from '../../lib/exportCardAsImage'

const isFilled = (value) => (Array.isArray(value) ? value.length > 0 : String(value ?? '').trim() !== '')
const percentFilled = (values) => (values.length ? Math.round((values.filter(isFilled).length / values.length) * 100) : 0)

export default function MyCardSnapshot() {
  const { brandKit, isVerified } = useAccount()
  const { notify } = useToast()
  const cardPath = `/card/${brandKit.username}`
  const shareUrl = `${window.location.origin}${cardPath}`
  const linkValues = Object.values(brandKit.links ?? {})
  const cardStats = [
    { label: 'Genres', value: String(brandKit.genres?.length ?? 0), section: 'identity' },
    { label: 'Links added', value: String(linkValues.filter(isFilled).length), section: 'links' },
    { label: 'Photos added', value: String([brandKit.profilePicture, brandKit.coverPhoto].filter(isFilled).length), section: 'visuals' },
  ]
  const cardReadiness = [
    {
      label: 'Profile',
      value: percentFilled([brandKit.displayName, brandKit.username, brandKit.tagline, brandKit.bio, brandKit.location, brandKit.bookingEmail]),
      section: 'identity',
    },
    { label: 'Media', value: percentFilled([brandKit.profilePicture, brandKit.coverPhoto]), section: 'visuals' },
    { label: 'Links', value: percentFilled(linkValues), section: 'links' },
  ]
  const initials = brandKit.displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
  const cardRef = useRef(null)
  const [copyState, setCopyState] = useState('idle')
  const [isExporting, setIsExporting] = useState(false)

  useEffect(() => {
    if (copyState === 'idle') return undefined
    const timer = setTimeout(() => setCopyState('idle'), 2000)
    return () => clearTimeout(timer)
  }, [copyState])

  const handleCopy = async () => {
    const copied = await copyText(shareUrl)
    setCopyState(copied ? 'copied' : 'error')
  }

  const handleExportCard = async () => {
    if (!cardRef.current) return
    setIsExporting(true)
    try {
      const filename = `${brandKit.username || 'card'}-profile.png`
      await exportCardAsImage(cardRef.current, filename)
      notify('Card downloaded successfully', 'success')
    } catch (error) {
      notify('Failed to export card. Please try again.', 'error')
      console.error('Export error:', error)
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title="My Card Snapshot"
        description="This is how your public card appears to venues, promoters and brands."
      />

      <div className="mb-4 flex flex-wrap justify-end gap-2">
        <Link to={builderLink('identity', 'card-snapshot')} className={`${BUTTON_GHOST} justify-center`}>
          <Pencil className="h-4 w-4" aria-hidden="true" />
          Edit Card
        </Link>
        <button
          type="button"
          onClick={handleExportCard}
          disabled={isExporting}
          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/15 disabled:opacity-60"
        >
          {isExporting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Rendering...
            </>
          ) : (
            <>
              <Download className="h-4 w-4" aria-hidden="true" />
              Download Card
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <GlassCard ref={cardRef} className="relative overflow-hidden p-0 lg:col-span-2">
          <div
            className="h-28 w-full"
            style={{
              background:
                'linear-gradient(135deg, rgb(99 102 241 / 0.55), rgb(30 41 59 / 0.6) 60%, rgb(6 7 10 / 0.2))',
            }}
          />
          <div className="-mt-10 px-6 pb-6">
            {brandKit.profilePicture ? (
              <img
                src={brandKit.profilePicture}
                alt={brandKit.displayName}
                className="h-20 w-20 rounded-full border border-white/20 object-cover shadow-lg"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-full border border-white/20 bg-zinc-900/80 font-display text-xl font-semibold text-white shadow-lg">
                {initials}
              </div>
            )}
            <h3 className="mt-4 inline-flex items-center gap-2 text-xl font-semibold text-white">
              {brandKit.displayName}
              {isVerified && <VerifiedBadge className="h-4 w-4" />}
            </h3>
            <p className="mt-1 text-sm text-zinc-300">{brandKit.tagline}</p>
            <p className="mt-1 text-xs text-zinc-500">{brandKit.location}</p>
            <p className="mt-4 text-sm leading-relaxed text-zinc-400">{brandKit.bio}</p>

            {SOCIAL_LINK_FIELDS.some((field) => brandKit.links[field.key]) && (
              <div className="mt-4 flex flex-wrap gap-2">
                {SOCIAL_LINK_FIELDS.filter((field) => brandKit.links[field.key]).map((field) => (
                  <a
                    key={field.key}
                    href={toHref(brandKit.links[field.key])}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={field.label}
                    title={field.label}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] transition hover:bg-white/[0.08]"
                  >
                    <SocialPlatformIcon platform={field.key} className="h-4 w-4 text-white" />
                  </a>
                ))}
              </div>
            )}

            <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-3">
              <p className="text-[11px] tracking-wider text-zinc-500 uppercase">Share link</p>
              <p className="mt-1 truncate font-mono text-sm text-zinc-200">
                {window.location.host}
                {cardPath}
              </p>
              <button
                type="button"
                onClick={handleCopy}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/15"
              >
                {copyState === 'copied' ? (
                  <Check className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                )}
                {copyState === 'copied' ? 'Link copied' : copyState === 'error' ? 'Copy failed' : 'Copy Share Link'}
              </button>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Link to={cardPath} target="_blank" rel="noreferrer" className={`${BUTTON_GHOST} justify-center`}>
                  Open Public Card
                </Link>
                <Link to={builderLink('identity', 'card-snapshot')} className={`${BUTTON_GHOST} justify-center`}>
                  Edit Profile
                </Link>
              </div>
            </div>
          </div>
        </GlassCard>

        <div className="flex flex-col gap-4 lg:col-span-3">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {cardStats.map((stat) => (
              <Link key={stat.label} to={builderLink(stat.section, 'card-snapshot')} className="block rounded-2xl transition hover:-translate-y-0.5">
                <GlassCard className="h-full p-5">
                  <p className="text-xs text-zinc-400">{stat.label}</p>
                  <p className="mt-2 font-display text-2xl font-semibold text-white">{stat.value}</p>
                </GlassCard>
              </Link>
            ))}
          </div>

          <GlassCard className="flex-1">
            <h3 className="text-sm font-medium text-white">Profile readiness</h3>
            <div className="mt-6 grid grid-cols-1 justify-items-center gap-6 sm:grid-cols-3">
              {cardReadiness.map((item) => (
                <Link key={item.label} to={builderLink(item.section, 'card-snapshot')} className="rounded-2xl transition hover:opacity-80">
                  <ProgressRing value={item.value} label={item.label} />
                </Link>
              ))}
            </div>
          </GlassCard>
        </div>
      </div>
    </>
  )
}
