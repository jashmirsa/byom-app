import TextField from '../../components/TextField'
import SocialPlatformIcon from '../../components/SocialPlatformIcon'
import { SOCIAL_LINK_FIELDS } from '../../lib/brandKit'

// Section 3: social and platform links. Saved with the identity fields and mirrored into the press kit.
export default function LinksSection({ draft, setDraft }) {
  const setLink = (key) => (event) =>
    setDraft((current) => ({ ...current, links: { ...current.links, [key]: event.target.value } }))

  return (
    <section id="builder-links" className="glass scroll-mt-28 flex flex-col gap-5 rounded-2xl p-6">
      <div>
        <h2 className="text-sm font-semibold text-white">3. Social & Links</h2>
        <p className="mt-1 text-xs text-zinc-500">Shown on your card and EPK. Leave a platform blank to hide it.</p>
      </div>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {SOCIAL_LINK_FIELDS.map((field) => (
          <TextField
            key={field.key}
            label={
              <span className="inline-flex items-center gap-2">
                <SocialPlatformIcon platform={field.key} className="h-3.5 w-3.5 text-zinc-300" />
                {field.label}
              </span>
            }
            value={draft.links[field.key] ?? ''}
            onChange={setLink(field.key)}
            placeholder={field.placeholder}
          />
        ))}
      </div>
    </section>
  )
}
