import { useState } from 'react'
import { ArrowDown, ArrowUp, ExternalLink, Pencil, Plus, Save, Trash2, Undo2 } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { useNavigationOrder } from '../../context/NavigationOrderContext'
import { BLOCK_TYPES, createBlock } from '../../lib/adminNav'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../../lib/classes'

const BLOCK_LABELS = { heading: 'Heading', card: 'Text card', metric: 'Metric tile', link: 'Action link' }

const CONTROL_BUTTON =
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-zinc-400 transition hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-30'

const FROSTED = 'rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl'

function isSafeUrl(value) {
  return typeof value === 'string' && /^https?:\/\//i.test(value.trim())
}

export default function CustomPageView() {
  const { slug } = useParams()
  const { customPages, customPagesReady } = useNavigationOrder()

  if (!customPagesReady) {
    return <p className="p-6 text-sm text-zinc-500">Loading page...</p>
  }

  const page = customPages.find((item) => item.slug === slug)
  if (!page) {
    return (
      <div className={`${FROSTED} m-2 max-w-xl`}>
        <h1 className="text-lg font-semibold text-white">Page not found</h1>
        <p className="mt-2 text-sm text-zinc-400">No custom page exists at this address.</p>
      </div>
    )
  }

  // Keyed by slug so the draft resets when the admin opens a different page.
  return <CustomPageCanvas key={page.slug} page={page} />
}

function CustomPageCanvas({ page }) {
  const { saveCustomPage } = useNavigationOrder()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState({ title: page.title, blocks: page.blocks })
  const [saving, setSaving] = useState(false)

  const savedKey = JSON.stringify({ title: page.title, blocks: page.blocks })
  const dirty = JSON.stringify(draft) !== savedKey

  const updateBlock = (id, patch) =>
    setDraft((current) => ({
      ...current,
      blocks: current.blocks.map((block) => (block.id === id ? { ...block, ...patch } : block)),
    }))

  const removeBlock = (id) =>
    setDraft((current) => ({ ...current, blocks: current.blocks.filter((block) => block.id !== id) }))

  const moveBlock = (index, direction) =>
    setDraft((current) => {
      const target = index + direction
      if (target < 0 || target >= current.blocks.length) return current
      const blocks = [...current.blocks]
      ;[blocks[index], blocks[target]] = [blocks[target], blocks[index]]
      return { ...current, blocks }
    })

  const addBlock = (type) => setDraft((current) => ({ ...current, blocks: [...current.blocks, createBlock(type)] }))

  const handleSave = async () => {
    const title = draft.title.trim().slice(0, 60) || page.title
    setSaving(true)
    const ok = await saveCustomPage(page.slug, { title, blocks: draft.blocks })
    setSaving(false)
    if (ok) {
      setDraft((current) => ({ ...current, title }))
      setEditing(false)
    }
  }

  const handleDiscard = () => setDraft({ title: page.title, blocks: page.blocks })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {editing ? (
          <>
            {dirty && (
              <button type="button" onClick={handleDiscard} className={`${BUTTON_GHOST} h-10 px-4 text-sm`}>
                <Undo2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Discard
              </button>
            )}
            <button type="button" onClick={handleSave} disabled={!dirty || saving} className={`${BUTTON_PRIMARY} h-10 px-4 text-sm`}>
              <Save className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              {saving ? 'Saving...' : 'Save page'}
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setEditing(true)} className={`${BUTTON_GHOST} h-10 px-4 text-sm`}>
            <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Edit page
          </button>
        )}
      </div>

      <section className="hero-chrome-ribbon relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-2 bottom-0 origin-bottom-right select-none text-[84px] leading-none font-black tracking-tight text-white/[0.05] sm:text-[120px]"
        >
          B.Y.O.M
        </span>
        <span aria-hidden="true" className="block h-1 w-12 rounded-full bg-[var(--byom-accent)]" />
        <p className="mt-4 text-[11px] tracking-[0.2em] text-zinc-400 uppercase">Custom page</p>
        {editing ? (
          <input
            aria-label="Page title"
            value={draft.title}
            maxLength={60}
            onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
            className={`${FIELD_INPUT} mt-2 h-11 w-full max-w-md py-2 text-lg`}
          />
        ) : (
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">{draft.title}</h1>
        )}
      </section>

      {draft.blocks.length === 0 && !editing && (
        <p className="text-sm text-zinc-500">This page has no content yet.</p>
      )}

      {!editing && (
        <div className="grid gap-4 md:grid-cols-2">
          {draft.blocks.map((block) => (
            <ViewBlock key={block.id} block={block} />
          ))}
        </div>
      )}

      {editing && (
        <div className="flex flex-col gap-3">
          {draft.blocks.map((block, index) => (
            <div key={block.id} className={`${FROSTED} flex flex-col gap-3`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] tracking-wide text-zinc-500 uppercase">{BLOCK_LABELS[block.type] ?? 'Block'}</span>
                <div className="ml-auto flex items-center gap-1.5">
                  <button
                    type="button"
                    className={CONTROL_BUTTON}
                    onClick={() => moveBlock(index, -1)}
                    disabled={index === 0}
                    aria-label="Move block up"
                  >
                    <ArrowUp className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={CONTROL_BUTTON}
                    onClick={() => moveBlock(index, 1)}
                    disabled={index === draft.blocks.length - 1}
                    aria-label="Move block down"
                  >
                    <ArrowDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button type="button" className={CONTROL_BUTTON} onClick={() => removeBlock(block.id)} aria-label="Remove block">
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <BlockFields block={block} onChange={(patch) => updateBlock(block.id, patch)} />
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-2">
            {BLOCK_TYPES.map((type) => (
              <button key={type} type="button" onClick={() => addBlock(type)} className={`${BUTTON_GHOST} h-9 px-3 text-xs`}>
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                {BLOCK_LABELS[type]}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function BlockFields({ block, onChange }) {
  if (block.type === 'heading') {
    return (
      <input
        aria-label="Heading text"
        value={block.text ?? ''}
        maxLength={120}
        onChange={(event) => onChange({ text: event.target.value })}
        className={`${FIELD_INPUT} h-10 w-full py-2 text-base`}
      />
    )
  }
  if (block.type === 'card') {
    return (
      <>
        <input
          aria-label="Card title"
          value={block.title ?? ''}
          maxLength={80}
          onChange={(event) => onChange({ title: event.target.value })}
          className={`${FIELD_INPUT} h-10 w-full py-2`}
        />
        <textarea
          aria-label="Card body"
          value={block.body ?? ''}
          maxLength={1000}
          rows={4}
          onChange={(event) => onChange({ body: event.target.value })}
          className={`${FIELD_INPUT} w-full py-2`}
        />
      </>
    )
  }
  if (block.type === 'metric') {
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        <input
          aria-label="Metric label"
          value={block.label ?? ''}
          maxLength={60}
          onChange={(event) => onChange({ label: event.target.value })}
          className={`${FIELD_INPUT} h-10 w-full py-2`}
        />
        <input
          aria-label="Metric value"
          value={block.value ?? ''}
          maxLength={40}
          onChange={(event) => onChange({ value: event.target.value })}
          className={`${FIELD_INPUT} h-10 w-full py-2`}
        />
      </div>
    )
  }
  if (block.type === 'link') {
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        <input
          aria-label="Link label"
          value={block.label ?? ''}
          maxLength={60}
          onChange={(event) => onChange({ label: event.target.value })}
          className={`${FIELD_INPUT} h-10 w-full py-2`}
        />
        <input
          aria-label="Link URL"
          value={block.url ?? ''}
          maxLength={500}
          placeholder="https://"
          onChange={(event) => onChange({ url: event.target.value })}
          className={`${FIELD_INPUT} h-10 w-full py-2`}
        />
      </div>
    )
  }
  return null
}

function ViewBlock({ block }) {
  if (block.type === 'heading') {
    return <h2 className="text-xl font-semibold text-white md:col-span-2">{block.text}</h2>
  }
  if (block.type === 'card') {
    return (
      <div className={FROSTED}>
        <h3 className="text-sm font-semibold text-white">{block.title}</h3>
        <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-zinc-400">{block.body}</p>
      </div>
    )
  }
  if (block.type === 'metric') {
    return (
      <div className={FROSTED}>
        <p className="text-[11px] tracking-wide text-zinc-500 uppercase">{block.label}</p>
        <p className="mt-2 text-3xl font-semibold text-white">{block.value}</p>
      </div>
    )
  }
  if (block.type === 'link') {
    const label = block.label || block.url || 'Open link'
    if (!isSafeUrl(block.url)) {
      return <div className={`${FROSTED} text-sm text-zinc-400`}>{label}</div>
    }
    return (
      <a
        href={block.url.trim()}
        target="_blank"
        rel="noopener noreferrer"
        className={`${FROSTED} flex items-center justify-between gap-3 text-sm font-medium text-white transition hover:bg-white/[0.08]`}
      >
        {label}
        <ExternalLink className="h-4 w-4 shrink-0 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />
      </a>
    )
  }
  return null
}
