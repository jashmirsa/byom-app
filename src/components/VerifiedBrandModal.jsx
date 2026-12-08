import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import Modal from './Modal'
import Segmented from './Segmented'
import TextField from './TextField'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../lib/classes'
import { newId } from '../lib/sync'
import {
  BRAND_CATEGORY_OPTIONS,
  LOGO_BACKGROUND_OPTIONS,
  LOGO_MAX_BYTES,
  LOGO_TYPES,
  OPPORTUNITY_OPTIONS,
} from '../lib/verifiedBrands'

const EMPTY_BRAND = {
  name: '',
  logoUrl: '',
  logoBackground: 'dark',
  category: BRAND_CATEGORY_OPTIONS[0],
  opportunityType: 'brand_deal',
  regionCity: '',
  contactName: '',
  contactRole: '',
  contactEmail: '',
  contactPhone: '',
  instagramHandle: '',
  websiteUrl: '',
  pitchNote: '',
  isVerified: true,
  isFeatured: false,
  isActive: true,
}

function Toggle({ label, description, checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center justify-between gap-4 rounded-xl border border-white/15 bg-white/[0.03] px-4 py-3 text-left transition hover:bg-white/[0.06]"
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-white">{label}</span>
        <span className="block text-xs text-zinc-400">{description}</span>
      </span>
      <span
        aria-hidden="true"
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-white' : 'bg-white/20'}`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-zinc-950 transition ${checked ? 'left-[22px]' : 'left-0.5'}`}
        />
      </span>
    </button>
  )
}

// Admin-only add/edit form. onSave(values, logoFile) resolves to true when the save succeeded.
export default function VerifiedBrandModal({ brand, onSave, onDelete, onClose }) {
  const [form, setForm] = useState(() => (brand ? { ...brand } : { ...EMPTY_BRAND }))
  const [brandId] = useState(() => brand?.id ?? newId())
  const [logoFile, setLogoFile] = useState(null)
  const [preview, setPreview] = useState('')
  const previewRef = useRef('')
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [logoError, setLogoError] = useState('')
  const inputRef = useRef(null)

  // Revoke the last object URL when the modal closes.
  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
  }, [])

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))
  const setFlag = (key) => (value) => setForm((current) => ({ ...current, [key]: value }))

  const handleFile = (file) => {
    if (!file) return
    if (!LOGO_TYPES.includes(file.type)) {
      setLogoError('Logo must be a PNG, JPG, WebP or SVG file.')
      return
    }
    if (file.size > LOGO_MAX_BYTES) {
      setLogoError('Logo must be 2 MB or smaller.')
      return
    }
    setLogoError('')
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    const url = URL.createObjectURL(file)
    previewRef.current = url
    setPreview(url)
    setLogoFile(file)
  }

  const removeLogo = () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = ''
    setPreview('')
    setLogoFile(null)
    setForm((current) => ({ ...current, logoUrl: '' }))
  }

  const shownLogo = preview || form.logoUrl

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = {}
    if (!form.name.trim()) nextErrors.name = 'Enter a brand or promoter name.'
    if (form.contactEmail.trim() && !form.contactEmail.includes('@')) nextErrors.contactEmail = 'Enter a valid email.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSaving(true)
    const ok = await onSave({ ...form, id: brandId }, logoFile)
    setSaving(false)
    if (ok) onClose()
  }

  const isNew = !brand

  return (
    <Modal title={isNew ? 'Add verified brand' : 'Edit verified brand'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <section className="flex flex-col gap-4">
          <h3 className="text-xs font-semibold tracking-[0.14em] text-zinc-400 uppercase">Logo</h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault()
                handleFile(event.dataTransfer.files?.[0])
              }}
              className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-white/20 bg-white/[0.02] p-4 text-center"
            >
              <div
                className={`flex h-24 w-full items-center justify-center rounded-xl border border-white/10 p-3 ${
                  form.logoBackground === 'light' ? 'bg-white' : 'bg-zinc-950'
                }`}
              >
                {shownLogo ? (
                  <img src={shownLogo} alt="Logo preview" className="max-h-full max-w-full object-contain" />
                ) : (
                  <ImagePlus className="h-6 w-6 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
                )}
              </div>
              <p className="text-xs text-zinc-400">Drop a PNG, JPG, WebP or SVG here (max 2 MB)</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => inputRef.current?.click()} className={BUTTON_GHOST}>
                  {shownLogo ? 'Replace' : 'Choose file'}
                </button>
                {shownLogo && (
                  <button type="button" onClick={removeLogo} className={BUTTON_GHOST}>
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    Remove
                  </button>
                )}
              </div>
              <input
                ref={inputRef}
                type="file"
                accept={LOGO_TYPES.join(',')}
                aria-label="Upload brand logo"
                className="sr-only"
                onChange={(event) => {
                  handleFile(event.target.files?.[0])
                  event.target.value = ''
                }}
              />
              {logoError && <p role="alert" className="text-xs text-rose-300">{logoError}</p>}
            </div>

            <div className="flex flex-col gap-4">
              <Segmented
                label="Logo background preview"
                options={LOGO_BACKGROUND_OPTIONS}
                value={form.logoBackground}
                onChange={setFlag('logoBackground')}
              />
              <TextField
                label="Or paste a logo URL"
                type="url"
                value={form.logoUrl}
                onChange={(event) => {
                  removeLogo()
                  setForm((current) => ({ ...current, logoUrl: event.target.value }))
                }}
                placeholder="https://"
              />
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextField label="Brand or promoter name" value={form.name} onChange={set('name')} error={errors.name} />
          <TextField label="Category" value={form.category} onChange={set('category')} options={BRAND_CATEGORY_OPTIONS} />
          <TextField label="Relevance" value={form.opportunityType} onChange={set('opportunityType')} options={OPPORTUNITY_OPTIONS} />
          <TextField label="Region or city" value={form.regionCity} onChange={set('regionCity')} placeholder="e.g. Johannesburg, South Africa" />
        </section>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextField label="Contact name" value={form.contactName} onChange={set('contactName')} />
          <TextField label="Contact role" value={form.contactRole} onChange={set('contactRole')} placeholder="e.g. Talent Buyer" />
          <TextField label="Contact email" type="email" value={form.contactEmail} onChange={set('contactEmail')} error={errors.contactEmail} />
          <TextField label="WhatsApp or phone" type="tel" value={form.contactPhone} onChange={set('contactPhone')} placeholder="+27 ..." />
          <TextField label="Instagram handle" value={form.instagramHandle} onChange={set('instagramHandle')} placeholder="@handle" />
          <TextField label="Website" type="url" value={form.websiteUrl} onChange={set('websiteUrl')} placeholder="https://" />
        </section>

        <TextField
          label="Insider pitch note"
          value={form.pitchNote}
          onChange={set('pitchNote')}
          rows={3}
          wide
          placeholder="What makes this contact worth pitching, and how to open the conversation."
        />

        <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Toggle label="Verified" description="Show the verified badge" checked={form.isVerified} onChange={setFlag('isVerified')} />
          <Toggle label="Featured" description="Show in the spotlight row" checked={form.isFeatured} onChange={setFlag('isFeatured')} />
          <Toggle label="Active" description="Visible to all members" checked={form.isActive} onChange={setFlag('isActive')} />
        </section>

        <div className="flex flex-col-reverse gap-3 border-t border-white/10 pt-4 sm:flex-row sm:justify-end">
          {!isNew && onDelete && (
            <button type="button" onClick={() => onDelete(brand.id)} className={`${BUTTON_GHOST} sm:mr-auto`}>
              <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Delete entry
            </button>
          )}
          <button type="button" onClick={onClose} className={BUTTON_GHOST}>
            Cancel
          </button>
          <button type="submit" disabled={saving} className={BUTTON_PRIMARY}>
            {saving ? 'Saving...' : isNew ? 'Add to directory' : 'Save changes'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
