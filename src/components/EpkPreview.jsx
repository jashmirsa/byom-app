import { KIT_LINK_FIELDS, isHeroPhoto, toHref, youtubeThumbnail } from '../lib/media'
import { ACCOUNT_TYPE_LABELS } from '../lib/accountLabels'
import SocialPlatformIcon from './SocialPlatformIcon'
import VerifiedBadge from './VerifiedBadge'

// Live preview of the press kit. Mirrors the PDF layout using the selected theme.
export default function EpkPreview({ kit, role, photos, mixes, verified = false, logo = '' }) {
  const isLight = kit.theme === 'light'
  const highlights = kit.highlights[role] ?? []
  const tags = kit.tags[role] ?? []
  const links = KIT_LINK_FIELDS.filter((field) => kit.links[field.key]?.trim())
  const muted = isLight ? 'text-zinc-500' : 'text-zinc-400'
  const surface = isLight ? 'border-zinc-200 bg-white text-zinc-900' : 'glass text-white'
  const tile = isLight ? 'bg-zinc-100' : 'bg-white/5'
  const pill = isLight ? 'border-zinc-300 text-zinc-700' : 'border-white/15 text-zinc-200'
  // White glyphs need a dark disc on the light theme to stay visible.
  const iconBadge = isLight ? 'bg-zinc-900' : 'bg-white/10'

  return (
    <article className={`rounded-3xl border p-5 sm:p-6 md:p-8 ${surface}`} aria-label="Press kit preview">
      {logo && <img src={logo} alt="" className="mb-5 max-h-14 max-w-[200px] bg-transparent object-contain" />}
      <p className={`text-[11px] uppercase tracking-[0.18em] ${muted}`}>
        {role === 'dj' ? ACCOUNT_TYPE_LABELS.dj : 'Creator'} · {kit.location}
      </p>
      <h2 className="mt-2 flex items-center gap-3 font-display text-3xl font-semibold uppercase tracking-wide">
        {kit.displayName || 'Artist'}
        {verified && <VerifiedBadge className="h-5 w-5" />}
      </h2>
      <p className={`mt-1 text-sm ${muted}`}>{kit.tagline}</p>

      {kit.shortBio && <p className="mt-5 text-base font-medium leading-relaxed">{kit.shortBio}</p>}
      {kit.fullBio && <p className={`mt-3 whitespace-pre-line text-sm leading-relaxed ${muted}`}>{kit.fullBio}</p>}

      {highlights.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {highlights.map((item) => (
            <div key={item.id} className={`rounded-2xl p-3 ${tile}`}>
              <p className="truncate text-lg font-semibold">{item.value}</p>
              <p className={`truncate text-[10px] uppercase tracking-[0.12em] ${muted}`}>{item.label}</p>
            </div>
          ))}
        </div>
      )}

      {tags.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span key={tag} className={`rounded-full border px-3 py-1 text-xs ${pill}`}>
              {tag}
            </span>
          ))}
        </div>
      )}

      <div className="mt-6">
        {photos.length > 0 ? (
          <div className="grid grid-cols-2 gap-3">
            {photos.map((photo, index) => {
              const hero = isHeroPhoto(index, photos.length)
              return (
                <img
                  key={photo.id}
                  src={photo.dataUrl}
                  alt={photo.name}
                  className={`w-full rounded-xl object-cover object-top ${hero ? 'col-span-2 aspect-[16/9]' : 'aspect-[4/5]'}`}
                />
              )
            })}
          </div>
        ) : (
          <p className={`rounded-xl border border-dashed p-6 text-center text-sm ${muted} ${isLight ? 'border-zinc-300' : 'border-white/15'}`}>
            No press photos selected yet.
          </p>
        )}
      </div>

      {mixes.length > 0 && (
        <div className="mt-6">
          <p className={`mb-3 text-[11px] uppercase tracking-[0.18em] ${muted}`}>Featured mixes</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {mixes.map((mix) => (
              <div key={mix.id} className={`overflow-hidden rounded-xl ${tile}`}>
                <img src={youtubeThumbnail(mix.youtubeId)} alt="" className="aspect-video w-full object-cover" />
                <div className="p-3">
                  <p className="truncate text-sm font-medium">{mix.title}</p>
                  <p className={`truncate text-xs ${muted}`}>{mix.genre || 'Mix'} · {mix.duration || 'Duration TBC'}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {(links.length > 0 || kit.bookingEmail) && (
        <div className="mt-6 flex flex-wrap gap-2">
          {links.map((field) => (
            <a
              key={field.key}
              href={toHref(kit.links[field.key])}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs transition hover:border-white/40 ${pill}`}
            >
              <span className={`flex h-5 w-5 items-center justify-center rounded-full ${iconBadge}`}>
                <SocialPlatformIcon platform={field.key} className="h-3 w-3 text-white" />
              </span>
              {field.label}
            </a>
          ))}
          {kit.bookingEmail && (
            <a
              href={`mailto:${kit.bookingEmail}`}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${pill}`}
            >
              <span className={`flex h-5 w-5 items-center justify-center rounded-full ${iconBadge}`}>
                <SocialPlatformIcon platform="email" className="h-3 w-3 text-white" />
              </span>
              {kit.bookingEmail}
            </a>
          )}
        </div>
      )}
    </article>
  )
}
