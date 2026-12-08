import { useState } from 'react'
import { Copy, ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import CardMediaPanel from '../../components/CardMediaPanel'
import PageHeader from '../../components/PageHeader'
import SaveChangesButton from '../../components/SaveChangesButton'
import { useAccount } from '../../context/AccountContext'
import { BUTTON_GHOST } from '../../lib/classes'
import { CARD_VISIBILITY_LABELS } from '../../lib/brandKit'
import { useToast } from '../../context/ToastContext'
import { useSaveAction } from '../../hooks/useSaveAction'

function VisibilityRow({ label, visible, onToggle }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
      <span className="text-sm text-zinc-200">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={visible}
        aria-label={label}
        onClick={onToggle}
        className={`relative h-6 w-11 shrink-0 rounded-full border transition ${
          visible ? 'border-white/30 bg-white' : 'border-white/10 bg-white/5'
        }`}
      >
        <span
          className={`absolute top-[3px] h-4 w-4 rounded-full transition-all ${
            visible ? 'left-[23px] bg-zinc-950' : 'left-[3px] bg-zinc-500'
          }`}
        />
      </button>
    </div>
  )
}

function ConnectedTile({ label, status }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
      <span className="text-sm text-zinc-300">{label}</span>
      <span className="truncate text-xs text-zinc-400">{status}</span>
    </div>
  )
}

export default function MyCard() {
  const { brandKit, cardVisibility, updateCardVisibility, saveAccount, isDJ } = useAccount()
  const { notify } = useToast()
  const [previewKey, setPreviewKey] = useState(0)
  const [visibilityDraft, setVisibilityDraft] = useState(cardVisibility)
  const cardPath = `/card/${brandKit.username}`
  const shareUrl = `${window.location.origin}${cardPath}`

  const visibilityKeys = Object.keys(CARD_VISIBILITY_LABELS).filter((key) => isDJ || key !== 'featuredMixes')
  const visibilityDirty = Object.keys(CARD_VISIBILITY_LABELS).some(
    (key) => visibilityDraft[key] !== cardVisibility[key],
  )

  const saveVisibility = async () => {
    for (const key of Object.keys(CARD_VISIBILITY_LABELS)) {
      if (visibilityDraft[key] !== cardVisibility[key]) updateCardVisibility(key, visibilityDraft[key])
    }
    const result = await saveAccount()
    if (result.ok) setPreviewKey((value) => value + 1)
    return result
  }

  const visibility = useSaveAction(saveVisibility, visibilityDirty)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      notify('Share link copied')
    } catch {
      notify('Could not copy the link. Copy it from the address above.', 'error')
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Account & Settings"
        title="My Card"
        description="Control what your public booking card shows. The preview on the right updates after you save."
        actions={<SaveChangesButton status={visibility.status} dirty={visibilityDirty} onClick={visibility.run} />}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[2fr_3fr]">
        <div className="flex flex-col gap-6 self-start">
          <CardMediaPanel onChanged={() => setPreviewKey((value) => value + 1)} />

          <section className="glass flex flex-col gap-3 rounded-2xl p-6">
            <h2 className="mb-2 text-sm font-semibold text-white">Public sections</h2>
            {visibilityKeys.map((key) => (
              <VisibilityRow
                key={key}
                label={CARD_VISIBILITY_LABELS[key]}
                visible={visibilityDraft[key]}
                onToggle={() => setVisibilityDraft((current) => ({ ...current, [key]: !current[key] }))}
              />
            ))}
          </section>

          <section className="glass flex flex-col gap-3 rounded-2xl p-6">
            <h2 className="mb-2 text-sm font-semibold text-white">Connected</h2>
            <ConnectedTile label="Booking form" status={cardVisibility.bookingForm ? 'Active' : 'Hidden'} />
            <ConnectedTile label="Email forwarding" status={brandKit.bookingEmail || 'Not set'} />
            <ConnectedTile label="Public URL" status={cardPath} />
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={handleCopy} className={BUTTON_GHOST}>
                <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Copy Share Link
              </button>
              <Link to={cardPath} target="_blank" rel="noreferrer" className={BUTTON_GHOST}>
                <ExternalLink className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Open Public Card
              </Link>
            </div>
          </section>
        </div>

        <section className="glass flex flex-col gap-3 rounded-2xl p-4">
          <p className="px-2 pt-1 text-xs tracking-wide text-zinc-400 uppercase">Live preview</p>
          <iframe
            key={previewKey}
            src={cardPath}
            title="Public card preview"
            className="h-[720px] w-full rounded-xl border border-white/10 bg-obsidian-950"
          />
        </section>
      </div>

      <div className="mt-6 flex justify-end">
        <SaveChangesButton status={visibility.status} dirty={visibilityDirty} onClick={visibility.run} />
      </div>
    </>
  )
}
