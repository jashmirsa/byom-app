import { useState } from 'react'
import Modal from '../../components/Modal'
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
    is_published_public: plugin.is_published_public ?? false,
    pricing_type: pick('pricing_type', 'free'),
    price_zar: pick('price_zar', ''),
    price_usd: pick('price_usd', ''),
    tagline: pick('tagline'),
    description: pick('description'),
    features: features.join('\n'),
    logo_url: pick('logo_url'),
    insignia_url: pick('insignia_url'),
  }
}

const FIELD_CLASS =
  'w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none'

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
      setForm((current) => ({ ...current, [`${kind}_url`]: url }))
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setUploading('')
    }
  }

  const save = async (event) => {
    event.preventDefault()
    const isPaid = form.pricing_type === 'paid'
    const payload = {
      is_published_public: form.is_published_public,
      pricing_type: form.pricing_type,
      price_zar: isPaid && form.price_zar !== '' ? Number(form.price_zar) : null,
      price_usd: isPaid && form.price_usd !== '' ? Number(form.price_usd) : null,
      tagline: form.tagline.trim() || null,
      description: form.description.trim() || null,
      features: form.features.split('\n').map((line) => line.trim()).filter(Boolean),
      logo_url: form.logo_url || null,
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
    <Modal title="Storefront settings" onClose={() => !busy && onClose()} widthClass="max-w-2xl">
      <form onSubmit={save} className="flex flex-col gap-5">
        <label className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <span>
            <span className="block text-sm font-medium text-white">Publish to Public Plugins page</span>
            <span className="text-xs text-zinc-500">Shows this plugin on the public /plugins storefront.</span>
          </span>
          <input type="checkbox" checked={form.is_published_public} onChange={set('is_published_public')} className="h-4 w-4 accent-white" />
        </label>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="flex flex-col gap-1.5 text-xs tracking-wide text-zinc-500 uppercase">
            Pricing
            <select value={form.pricing_type} onChange={set('pricing_type')} className={FIELD_CLASS}>
              <option value="free">Free</option>
              <option value="paid">Paid</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-xs tracking-wide text-zinc-500 uppercase">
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
          <label className="flex flex-col gap-1.5 text-xs tracking-wide text-zinc-500 uppercase">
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

        <label className="flex flex-col gap-1.5 text-xs tracking-wide text-zinc-500 uppercase">
          Tagline
          <input value={form.tagline} onChange={set('tagline')} maxLength={140} className={FIELD_CLASS} />
        </label>
        <label className="flex flex-col gap-1.5 text-xs tracking-wide text-zinc-500 uppercase">
          Description
          <textarea value={form.description} onChange={set('description')} rows={3} className={FIELD_CLASS} />
        </label>
        <label className="flex flex-col gap-1.5 text-xs tracking-wide text-zinc-500 uppercase">
          Features (one per line)
          <textarea value={form.features} onChange={set('features')} rows={4} className={FIELD_CLASS} />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          {[
            ['logo', 'Logo'],
            ['insignia', 'Insignia'],
          ].map(([kind, label]) => (
            <div key={kind} className="flex flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-xs tracking-wide text-zinc-500 uppercase">{label}</p>
              {form[`${kind}_url`] ? (
                <img src={form[`${kind}_url`]} alt={`${label} preview`} className="h-12 w-auto max-w-full object-contain" />
              ) : (
                <p className="text-xs text-zinc-600">No image set</p>
              )}
              <label className={`${BUTTON_GHOST} cursor-pointer text-center`}>
                {uploading === kind ? 'Uploading…' : 'Upload image'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  disabled={uploading !== ''}
                  onChange={(event) => upload(kind, event.target.files?.[0])}
                />
              </label>
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-3">
          <button type="button" className={BUTTON_GHOST} disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={BUTTON_PRIMARY} disabled={busy || uploading !== ''}>
            {busy ? 'Saving…' : 'Save storefront'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
