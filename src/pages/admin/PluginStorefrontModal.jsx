import { useState } from 'react'
import Modal from '../../components/Modal'
import PluginProductCard from '../../components/PluginProductCard'
import { useToast } from '../../context/ToastContext'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'
import { updatePluginStorefront, uploadPluginMedia } from '../../lib/plugins'

const BYO_DJ_DEFAULTS = {
  tagline: 'Beat-locked DJ tools for Pioneer CDJ and Serato DJ Pro.',
  description: 'Build beat-locked quick edits, analyse tracks with 3-band RGB waveforms, and export straight to Pioneer CDJ/XDJ and Serato USB drives.',
  features: ['3-Band RGB Waveforms', 'Beat-Locked Quick DJ Edits', 'Native Pioneer CDJ & Serato DJ Pro USB Export'],
  pricing_type: 'paid',
  price_zar: 499,
  price_usd: 29,
  logo_url: '/plugins/byo-dj/byo-dj-logo.png',
  insignia_url: '/plugins/byo-dj/byo-dj-insignia.png',
}

function initialState(plugin) {
  // Until BYO DJ has storefront copy, the form starts from its known defaults.
  const seeding = plugin.slug === 'byo-dj' && !plugin.tagline
  const source = seeding ? { ...plugin, ...BYO_DJ_DEFAULTS } : plugin
  const pick = (key, fallback = '') => source[key] ?? fallback
  const features = Array.isArray(source.features) ? source.features : []
  return {
    name: plugin.name ?? '',
    release_status: plugin.release_status ?? 'available',
    is_published_public: plugin.is_published_public ?? false,
    show_in_hub: plugin.show_in_hub ?? true,
    pricing_type: pick('pricing_type', 'free'),
    price_zar: pick('price_zar', ''),
    price_usd: pick('price_usd', ''),
    tagline: pick('tagline'),
    description: pick('description'),
    features: features.join('\n'),
    banner_image_url: pick('banner_image_url'),
    banner_gradient_opacity: plugin.banner_gradient_opacity ?? 80,
    logo_url: pick('logo_url'),
    logo_scale: plugin.logo_scale ?? 100,
    insignia_url: pick('insignia_url'),
  }
}

const FIELD_CLASS =
  'w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none'
const LABEL_CLASS = 'flex flex-col gap-1.5 text-xs tracking-wide text-zinc-500 uppercase'
const MEDIA_KINDS = { banner: 'banner_image_url', logo: 'logo_url', insignia: 'insignia_url' }

function Toggle({ checked, onChange, label, hint }) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <span>
        <span className="block text-sm font-medium text-white">{label}</span>
        <span className="text-xs text-zinc-500">{hint}</span>
      </span>
      <input type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 accent-white" />
    </label>
  )
}

function Slider({ label, value, min, max, onChange, readout }) {
  return (
    <label className="flex flex-col gap-2 text-xs tracking-wide text-zinc-500 uppercase">
      <span className="flex items-center justify-between">
        {label}
        <span className="text-white normal-case tabular-nums">{readout ?? `${value}%`}</span>
      </span>
      <input type="range" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} className="accent-white" />
    </label>
  )
}

export default function PluginStorefrontModal({ plugin, onClose, onSaved }) {
  const { notify } = useToast()
  const [form, setForm] = useState(() => initialState(plugin))
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState('')

  const set = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value
    setForm((current) => ({ ...current, [key]: value }))
  }

  const upload = async (kind, file) => {
    if (!file) return
    setUploading(kind)
    try {
      const url = await uploadPluginMedia(file, plugin.slug, kind)
      setForm((current) => ({ ...current, [MEDIA_KINDS[kind]]: url }))
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setUploading('')
    }
  }

  const previewListing = {
    ...plugin,
    name: form.name.trim() || plugin.name,
    release_status: form.release_status,
    pricing_type: form.pricing_type,
    price_zar: form.price_zar === '' ? null : Number(form.price_zar),
    price_usd: form.price_usd === '' ? null : Number(form.price_usd),
    tagline: form.tagline.trim(),
    description: form.description.trim(),
    features: form.features.split('\n').map((line) => line.trim()).filter(Boolean),
    banner_image_url: form.banner_image_url || null,
    banner_gradient_opacity: form.banner_gradient_opacity,
    logo_url: form.logo_url || null,
    logo_scale: form.logo_scale,
    insignia_url: form.insignia_url || null,
  }

  const save = async (event) => {
    event.preventDefault()
    const isPaid = form.pricing_type === 'paid'
    const payload = {
      name: form.name.trim() || plugin.name,
      release_status: form.release_status,
      is_published_public: form.is_published_public,
      show_in_hub: form.show_in_hub,
      pricing_type: form.pricing_type,
      price_zar: isPaid && form.price_zar !== '' ? Number(form.price_zar) : null,
      price_usd: isPaid && form.price_usd !== '' ? Number(form.price_usd) : null,
      tagline: form.tagline.trim() || null,
      description: form.description.trim() || null,
      features: form.features.split('\n').map((line) => line.trim()).filter(Boolean),
      banner_image_url: form.banner_image_url || null,
      banner_gradient_opacity: form.banner_gradient_opacity,
      logo_url: form.logo_url || null,
      logo_scale: form.logo_scale,
      insignia_url: form.insignia_url || null,
    }
    if (isPaid && payload.price_zar == null && payload.price_usd == null) {
      notify('Set a ZAR or USD price for a paid plugin.', 'error')
      return
    }
    setBusy(true)
    try {
      const updated = await updatePluginStorefront(plugin.id, payload)
      notify(`${plugin.manifest_json?.name ?? plugin.name} storefront saved`)
      onSaved(updated)
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="Product card studio" onClose={() => !busy && onClose()} widthClass="max-w-5xl">
      <form onSubmit={save} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex max-h-[70vh] flex-col gap-5 overflow-y-auto pr-1">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={LABEL_CLASS}>
              Display name
              <input value={form.name} onChange={set('name')} maxLength={80} className={FIELD_CLASS} />
            </label>
            <label className={LABEL_CLASS}>
              Release status
              <select value={form.release_status} onChange={set('release_status')} className={FIELD_CLASS}>
                <option value="available">Available now</option>
                <option value="coming_soon">Coming soon</option>
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Toggle
              checked={form.show_in_hub}
              onChange={set('show_in_hub')}
              label="Show in Plugin Hub"
              hint="Visible to signed-in users."
            />
            <Toggle
              checked={form.is_published_public}
              onChange={set('is_published_public')}
              label="Show on public website"
              hint="Listed on the public /plugins page."
            />
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <p className="text-xs tracking-wide text-zinc-500 uppercase">Landscape snapshot</p>
            {form.banner_image_url && (
              <img src={form.banner_image_url} alt="Banner preview" className="aspect-[16/9] w-full rounded-lg object-cover" />
            )}
            <label className={`${BUTTON_GHOST} cursor-pointer text-center`}>
              {uploading === 'banner' ? 'Uploading…' : 'Upload banner (JPG, PNG, WebP)'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                disabled={uploading !== ''}
                onChange={(event) => upload('banner', event.target.files?.[0])}
              />
            </label>
            <Slider
              label="Gradient fade"
              value={form.banner_gradient_opacity}
              min={0}
              max={100}
              onChange={(value) => setForm((current) => ({ ...current, banner_gradient_opacity: value }))}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-xs tracking-wide text-zinc-500 uppercase">Logo / wordmark</p>
              {form.logo_url ? (
                <img src={form.logo_url} alt="Logo preview" className="h-12 w-auto max-w-full object-contain" />
              ) : (
                <p className="text-xs text-zinc-600">No logo set</p>
              )}
              <label className={`${BUTTON_GHOST} cursor-pointer text-center`}>
                {uploading === 'logo' ? 'Uploading…' : 'Upload logo'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  disabled={uploading !== ''}
                  onChange={(event) => upload('logo', event.target.files?.[0])}
                />
              </label>
              <Slider
                label="Logo size"
                value={form.logo_scale}
                min={50}
                max={200}
                onChange={(value) => setForm((current) => ({ ...current, logo_scale: value }))}
              />
            </div>

            <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-xs tracking-wide text-zinc-500 uppercase">Insignia</p>
              {form.insignia_url ? (
                <img src={form.insignia_url} alt="Insignia preview" className="h-12 w-12 object-contain" />
              ) : (
                <p className="text-xs text-zinc-600">No insignia set</p>
              )}
              <label className={`${BUTTON_GHOST} cursor-pointer text-center`}>
                {uploading === 'insignia' ? 'Uploading…' : 'Upload insignia'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  disabled={uploading !== ''}
                  onChange={(event) => upload('insignia', event.target.files?.[0])}
                />
              </label>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className={LABEL_CLASS}>
              Pricing
              <select value={form.pricing_type} onChange={set('pricing_type')} className={FIELD_CLASS}>
                <option value="free">Free</option>
                <option value="paid">Paid</option>
              </select>
            </label>
            <label className={LABEL_CLASS}>
              Price (ZAR)
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.price_zar}
                onChange={set('price_zar')}
                disabled={form.pricing_type !== 'paid'}
                className={`${FIELD_CLASS} disabled:opacity-40`}
              />
            </label>
            <label className={LABEL_CLASS}>
              Price (USD)
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.price_usd}
                onChange={set('price_usd')}
                disabled={form.pricing_type !== 'paid'}
                className={`${FIELD_CLASS} disabled:opacity-40`}
              />
            </label>
          </div>

          <label className={LABEL_CLASS}>
            Subtitle / tagline
            <input value={form.tagline} onChange={set('tagline')} maxLength={140} className={FIELD_CLASS} />
          </label>
          <label className={LABEL_CLASS}>
            Description
            <textarea value={form.description} onChange={set('description')} rows={3} className={FIELD_CLASS} />
          </label>
          <label className={LABEL_CLASS}>
            Feature tags (one per line)
            <textarea value={form.features} onChange={set('features')} rows={4} className={FIELD_CLASS} />
          </label>

          <div className="flex justify-end gap-3">
            <button type="button" className={BUTTON_GHOST} disabled={busy} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={BUTTON_PRIMARY} disabled={busy || uploading !== ''}>
              {busy ? 'Saving…' : 'Save product card'}
            </button>
          </div>
        </div>

        <aside className="flex flex-col gap-3">
          <p className="text-xs tracking-wide text-zinc-500 uppercase">Live preview</p>
          <PluginProductCard listing={previewListing}>
            <div className="flex flex-col gap-2">
              <span className={`${BUTTON_PRIMARY} pointer-events-none text-center opacity-80`}>Buy Now (EFT)</span>
              <span className={`${BUTTON_GHOST} pointer-events-none text-center`}>Have a Serial Key? Unlock</span>
            </div>
          </PluginProductCard>
        </aside>
      </form>
    </Modal>
  )
}
