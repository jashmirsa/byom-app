import { useEffect, useState } from 'react'
import { ArrowUpRight, ChevronDown, Plus, RotateCcw, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import TextField from '../TextField'
import { BUTTON_GHOST, FIELD_INPUT } from '../../lib/classes'
import { DEFAULT_HOMEPAGE } from '../../lib/homepageSettings'

const SURFACE = 'rounded-2xl border border-white/[0.08] bg-[#111114] p-5'
const HEX_PATTERN = /^#[0-9a-f]{6}$/i
const MAX_LIST_ITEMS = 12

// Calls onFocus(target) when any field inside is focused, so the preview can scroll to that section.
export function Section({ title, description, target, onFocus, defaultOpen = true, children }) {
  return <details open={defaultOpen} onFocus={() => target && onFocus?.(target)} className={`${SURFACE} group`}>
    <summary className="flex cursor-pointer list-none items-start justify-between gap-3 [&::-webkit-details-marker]:hidden">
      <div>
        <h2 className="font-display text-sm font-semibold text-white">{title}</h2>
        {description && <p className="mt-1 text-xs text-zinc-400">{description}</p>}
      </div>
      <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500 transition group-open:rotate-180" aria-hidden="true" />
    </summary>
    <div className="mt-4 flex flex-col gap-4">{children}</div>
  </details>
}

export function Slider({ label, value, onChange }) {
  return <label className="flex flex-col gap-2 text-xs text-zinc-400">
    <span className="flex justify-between"><span>{label}</span><span className="tabular-nums text-zinc-200">{value}%</span></span>
    <input type="range" min={0} max={100} value={value} onChange={(event) => onChange(Number(event.target.value))} className="accent-white" />
  </label>
}

export function ColorField({ label, value, fallback, onChange }) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])

  const commitText = (next) => {
    setText(next)
    if (HEX_PATTERN.test(next)) onChange(next.toLowerCase())
  }

  return <div className="flex items-center justify-between gap-3 text-xs text-zinc-400">
    <span>{label}</span>
    <div className="flex items-center gap-2">
      {fallback && fallback !== value && <button type="button" onClick={() => onChange(fallback)} aria-label={`Reset ${label} to default`} className="inline-flex items-center gap-1 rounded-full border border-white/10 px-2 py-1 text-[11px] text-zinc-300 hover:bg-white/5"><RotateCcw className="h-3 w-3" />Reset</button>}
      <input value={text} maxLength={7} onChange={(event) => commitText(event.target.value.trim())} aria-label={`${label} hex value`} className="w-24 rounded-lg border border-white/10 bg-[#0b0b0e] px-2 py-1.5 font-mono text-xs text-white outline-none focus:border-white/30" />
      <input type="color" value={value} onChange={(event) => onChange(event.target.value)} aria-label={label} className="h-9 w-12 cursor-pointer rounded-lg border border-white/10 bg-transparent" />
    </div>
  </div>
}

// Items are edited in place; renderFields receives the item and a patch function.
export function ListEditor({ label, items, onChange, createItem, addLabel, renderFields }) {
  return <div className="flex flex-col gap-3">
    <p className="text-xs text-zinc-400">{label}</p>
    {items.map((item, index) => <div key={index} className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-black/20 p-3">
      {renderFields(item, (patch) => onChange(items.map((current, i) => (i === index ? { ...current, ...patch } : current))))}
      <button type="button" onClick={() => onChange(items.filter((_, i) => i !== index))} className="inline-flex items-center gap-1 self-end text-[11px] text-zinc-400 hover:text-white"><X className="h-3 w-3" />Remove</button>
    </div>)}
    {items.length < MAX_LIST_ITEMS && <button type="button" onClick={() => onChange([...items, createItem()])} className={`${BUTTON_GHOST} self-start rounded-full px-4 py-2 text-xs`}><Plus className="h-3.5 w-3.5" />{addLabel}</button>}
  </div>
}

function LinkFields({ item, onChange }) {
  return <>
    <TextField label="Label" value={item.label} onChange={(event) => onChange({ label: event.target.value })} />
    <TextField label="Link" placeholder="#features, /route, https://… or auth:signup" value={item.href} onChange={(event) => onChange({ href: event.target.value })} />
  </>
}

export function HeaderEditor({ draft, setField, onFocus }) {
  const config = draft.headerConfig
  const update = (patch) => setField('headerConfig', { ...config, ...patch })

  return <Section title="Header & navigation" description="The top bar on byom.co.za." target="header" onFocus={onFocus} defaultOpen={false}>
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] text-emerald-300">Synced with App Studio</span>
        <span className="text-[11px] text-zinc-500">The logo updates automatically.</span>
      </div>
      <Link to="/admin/studio" className="inline-flex items-center gap-1 text-[11px] text-zinc-300 hover:text-white">Open App Studio <ArrowUpRight className="h-3 w-3" /></Link>
    </div>
    <ListEditor
      label="Navigation links"
      items={config.navLinks}
      onChange={(navLinks) => update({ navLinks })}
      createItem={() => ({ label: '', href: '' })}
      addLabel="Add nav link"
      renderFields={(item, change) => <LinkFields item={item} onChange={change} />}
    />
    <ListEditor
      label="Top-right buttons"
      items={config.ctaButtons}
      onChange={(ctaButtons) => update({ ctaButtons })}
      createItem={() => ({ label: '', href: '', style: 'text' })}
      addLabel="Add button"
      renderFields={(item, change) => <>
        <LinkFields item={item} onChange={change} />
        <label className="block text-xs text-zinc-400">Style<select value={item.style} onChange={(event) => change({ style: event.target.value })} className={`${FIELD_INPUT} mt-1.5`}><option value="outline">Outline</option><option value="text">Text</option><option value="solid">Solid accent</option></select></label>
      </>}
    />
  </Section>
}

export function ColorsEditor({ draft, setField }) {
  return <Section title="Colors & accents" description="Applies to the live homepage and the preview.">
    <ColorField label="Headings & primary copy" value={draft.primaryTextColor} fallback={DEFAULT_HOMEPAGE.primaryTextColor} onChange={(value) => setField('primaryTextColor', value)} />
    <ColorField label="Subheadings & descriptions" value={draft.secondaryTextColor} fallback={DEFAULT_HOMEPAGE.secondaryTextColor} onChange={(value) => setField('secondaryTextColor', value)} />
    <ColorField label="Accent (eyebrows, badges, buttons)" value={draft.accentColor} fallback={DEFAULT_HOMEPAGE.accentColor} onChange={(value) => setField('accentColor', value)} />
    <ColorField label="Card surface" value={draft.cardSurfaceColor} fallback={DEFAULT_HOMEPAGE.cardSurfaceColor} onChange={(value) => setField('cardSurfaceColor', value)} />
    <Slider label="Card border opacity" value={draft.cardBorderOpacity} onChange={(value) => setField('cardBorderOpacity', value)} />
  </Section>
}

export function FeaturesEditor({ draft, setField, onFocus }) {
  const section = draft.featuresSection
  const update = (patch) => setField('featuresSection', { ...section, ...patch })
  const updateCard = (index, patch) => update({ cards: section.cards.map((card, i) => (i === index ? { ...card, ...patch } : card)) })

  return <Section title="Features bento grid" description="The &ldquo;Everything you need&rdquo; section. Six cards in fixed positions." target="features" onFocus={onFocus} defaultOpen={false}>
    <TextField label="Eyebrow" value={section.eyebrow} onChange={(event) => update({ eyebrow: event.target.value })} />
    <TextField label="Section title" value={section.title} onChange={(event) => update({ title: event.target.value })} />
    <TextField label="Subtitle" rows={3} value={section.subtitle} onChange={(event) => update({ subtitle: event.target.value })} />
    {section.cards.map((card, index) => <div key={index} className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-black/20 p-3">
      <p className="text-[11px] font-medium text-zinc-300">Card {index + 1}</p>
      <TextField label="Badge / eyebrow (optional)" value={card.eyebrow} onChange={(event) => updateCard(index, { eyebrow: event.target.value })} />
      <TextField label="Title" value={card.title} onChange={(event) => updateCard(index, { title: event.target.value })} />
      <TextField label="Description" rows={2} value={card.text} onChange={(event) => updateCard(index, { text: event.target.value })} />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Link text (optional)" value={card.linkText} onChange={(event) => updateCard(index, { linkText: event.target.value })} />
        <TextField label="Link (optional)" placeholder="/card/byom or https://…" value={card.linkHref} onChange={(event) => updateCard(index, { linkHref: event.target.value })} />
      </div>
    </div>)}
  </Section>
}

export function SetupEditor({ draft, setField, onFocus }) {
  const section = draft.setupSection
  const update = (patch) => setField('setupSection', { ...section, ...patch })
  const updateStep = (index, patch) => update({ steps: section.steps.map((step, i) => (i === index ? { ...step, ...patch } : step)) })

  return <Section title="Set up once. Share everywhere." description="The steps section below the bento grid." target="setup" onFocus={onFocus} defaultOpen={false}>
    <TextField label="Eyebrow" value={section.eyebrow} onChange={(event) => update({ eyebrow: event.target.value })} />
    <TextField label="Heading" value={section.title} onChange={(event) => update({ title: event.target.value })} />
    <TextField label="Subheading" rows={3} value={section.text} onChange={(event) => update({ text: event.target.value })} />
    <div className="grid gap-3 sm:grid-cols-2">
      <TextField label="Button text" value={section.ctaText} onChange={(event) => update({ ctaText: event.target.value })} />
      <TextField label="Button link" placeholder="auth:signup, /route or https://…" value={section.ctaLink} onChange={(event) => update({ ctaLink: event.target.value })} />
    </div>
    {section.steps.map((step, index) => <div key={index} className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-black/20 p-3">
      <p className="text-[11px] font-medium text-zinc-300">Step {index + 1}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Step label" value={step.label} onChange={(event) => updateStep(index, { label: event.target.value })} />
        <TextField label="Title" value={step.title} onChange={(event) => updateStep(index, { title: event.target.value })} />
      </div>
      <TextField label="Description (optional)" rows={2} value={step.text} onChange={(event) => updateStep(index, { text: event.target.value })} />
    </div>)}
  </Section>
}

export function FooterEditor({ draft, setField, onFocus }) {
  const config = draft.footerConfig
  const update = (patch) => setField('footerConfig', { ...config, ...patch })

  return <Section title="Footer" description="Brand line, copyright, and links at the bottom of the page." target="footer" onFocus={onFocus} defaultOpen={false}>
    <TextField label="Tagline" value={config.tagline} onChange={(event) => update({ tagline: event.target.value })} />
    <TextField label="Description (optional)" rows={2} value={config.description} onChange={(event) => update({ description: event.target.value })} />
    <TextField label="Copyright line" value={config.copyright} onChange={(event) => update({ copyright: event.target.value })} />
    <ListEditor
      label="Footer navigation"
      items={config.navLinks}
      onChange={(navLinks) => update({ navLinks })}
      createItem={() => ({ label: '', href: '' })}
      addLabel="Add link"
      renderFields={(item, change) => <LinkFields item={item} onChange={change} />}
    />
    <ListEditor
      label="Legal links"
      items={config.legalLinks}
      onChange={(legalLinks) => update({ legalLinks })}
      createItem={() => ({ label: '', href: '' })}
      addLabel="Add legal link"
      renderFields={(item, change) => <LinkFields item={item} onChange={change} />}
    />
    <ListEditor
      label="Social links (hidden when the link is empty)"
      items={config.socialLinks}
      onChange={(socialLinks) => update({ socialLinks })}
      createItem={() => ({ label: '', href: '' })}
      addLabel="Add social link"
      renderFields={(item, change) => <LinkFields item={item} onChange={change} />}
    />
  </Section>
}
