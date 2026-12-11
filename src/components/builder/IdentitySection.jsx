import { useState } from 'react'
import TextField from '../../components/TextField'
import { useAccount } from '../../context/AccountContext'
import { CURRENCIES } from '../../lib/bookings'
import { normalizeSlug } from '../../lib/brandKit'
import { splitList } from '../../lib/media'
import { ACCOUNT_TYPE_LABELS } from '../../lib/accountLabels'

// Keeps raw text while typing so commas and spaces are not stripped mid-entry.
function TagEditor({ label, placeholder, initialTags, onCommit }) {
  const [text, setText] = useState(initialTags.join(', '))
  return (
    <TextField
      label={label}
      value={text}
      placeholder={placeholder}
      wide
      onChange={(event) => {
        setText(event.target.value)
        onCommit(splitList(event.target.value))
      }}
    />
  )
}

// Section 1: the identity fields every surface reads from (card, EPK, sidebar, invoices).
export default function IdentitySection({ draft, setDraft }) {
  const { accountType, isDJ } = useAccount()
  const slug = normalizeSlug(draft.username)
  const cardUrl = `${window.location.origin}/card/${slug || 'your-name'}`
  const epkUrl = `${window.location.origin}/epk/${slug || 'your-name'}`

  const setField = (key) => (event) => setDraft((current) => ({ ...current, [key]: event.target.value }))
  const setGenres = (genres) => setDraft((current) => ({ ...current, genres }))

  return (
    <section id="builder-identity" className="glass scroll-mt-28 flex flex-col gap-5 rounded-2xl p-6">
      <div>
        <h2 className="text-sm font-semibold text-white">2. Identity & Contact</h2>
        <p className="mt-1 text-xs text-zinc-500">Used on your public card, your EPK and across the app.</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs tracking-wide text-zinc-400 uppercase">Account Type</span>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-white">{ACCOUNT_TYPE_LABELS[accountType]}</span>
            <span className="inline-block rounded-full bg-accent/20 px-2.5 py-0.5 text-[10px] font-semibold text-accent">LOCKED</span>
          </div>
          <p className="mt-2 text-xs text-zinc-500">Single-role account, locked to your registered creator type.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <TextField label="Display name" value={draft.displayName} onChange={setField('displayName')} />
        <div className="flex flex-col gap-1.5">
          <TextField label="Username / card slug" value={draft.username} onChange={setField('username')} />
          <p className="truncate font-mono text-xs text-zinc-500">Card: {cardUrl}</p>
          <p className="truncate font-mono text-xs text-zinc-500">EPK: {epkUrl}</p>
        </div>
        <TextField label="Tagline" value={draft.tagline} onChange={setField('tagline')} wide />
        <TextField label="Full bio" value={draft.bio} onChange={setField('bio')} rows={4} wide />
        <TagEditor
          key={accountType}
          label={isDJ ? 'Genres' : 'Content niche'}
          placeholder={isDJ ? 'Afro-house, Deep house' : 'Lifestyle, Fashion'}
          initialTags={draft.genres}
          onCommit={setGenres}
        />
        <TextField label="Location" value={draft.location} onChange={setField('location')} />
        <TextField
          label="Booking email"
          type="email"
          value={draft.bookingEmail}
          onChange={setField('bookingEmail')}
          placeholder="Receives booking enquiries"
        />
        <TextField label="Phone / WhatsApp" value={draft.phone} onChange={setField('phone')} />
        <TextField label="Default currency" value={draft.defaultCurrency} onChange={setField('defaultCurrency')} options={CURRENCIES} />
      </div>
    </section>
  )
}
