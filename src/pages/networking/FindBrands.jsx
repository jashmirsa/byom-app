import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Copy, Plus, Send, Trash2, X } from 'lucide-react'
import Modal from '../../components/Modal'
import PageHeader from '../../components/PageHeader'
import Segmented from '../../components/Segmented'
import TextField from '../../components/TextField'
import CuratedDirectory from '../../components/CuratedDirectory'
import { useAdmin } from '../../context/AdminContext'
import { useAccount } from '../../context/AccountContext'
import { useMedia } from '../../context/MediaContext'
import { useNetworking } from '../../context/NetworkingContext'
import { useToast } from '../../context/ToastContext'
import { CURRENCIES } from '../../lib/bookings'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../../lib/classes'
import { formatMoney, toZar } from '../../lib/format'
import {
  BRAND_CATEGORIES,
  BRAND_FILTERS,
  BRAND_STATUSES,
  PITCH_TYPES,
  buildArtistProfile,
  buildPitch,
  isOverdue,
} from '../../lib/networking'

const FILTER_OPTIONS = BRAND_FILTERS.map((value) => ({ value, label: value }))
const CLOSED_STATUSES = ['Confirmed', 'Passed']

const EMPTY_BRAND = {
  brandName: '',
  category: 'Lifestyle',
  contactName: '',
  email: '',
  instagram: '',
  status: 'Lead',
  followUpDate: '',
  dealValue: '',
  dealCurrency: 'ZAR',
  notes: '',
}

function AddBrandModal({ onSubmit, onClose }) {
  const [form, setForm] = useState(EMPTY_BRAND)
  const [errors, setErrors] = useState({})

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const handleSubmit = (event) => {
    event.preventDefault()
    const nextErrors = {}
    if (!form.brandName.trim()) nextErrors.brandName = 'Enter a brand name.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    onSubmit({
      ...form,
      brandName: form.brandName.trim(),
      dealValue: Number(form.dealValue) || 0,
    })
  }

  return (
    <Modal title="Add brand" onClose={onClose}>
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <TextField label="Brand name" value={form.brandName} onChange={set('brandName')} error={errors.brandName} />
        <TextField label="Category" value={form.category} onChange={set('category')} options={BRAND_CATEGORIES} />
        <TextField label="Contact person" value={form.contactName} onChange={set('contactName')} />
        <TextField label="Email" type="email" value={form.email} onChange={set('email')} />
        <TextField label="Instagram" value={form.instagram} onChange={set('instagram')} />
        <TextField label="Status" value={form.status} onChange={set('status')} options={BRAND_STATUSES} />
        <TextField label="Follow-up date" type="date" value={form.followUpDate} onChange={set('followUpDate')} />
        <TextField label="Deal value" type="number" value={form.dealValue} onChange={set('dealValue')} />
        <TextField label="Currency" value={form.dealCurrency} onChange={set('dealCurrency')} options={CURRENCIES} />
        <TextField label="Notes" value={form.notes} onChange={set('notes')} rows={3} wide />
        <div className="flex justify-end gap-3 md:col-span-2">
          <button type="button" onClick={onClose} className={BUTTON_GHOST}>
            Cancel
          </button>
          <button type="submit" className={BUTTON_PRIMARY}>
            Add brand
          </button>
        </div>
      </form>
    </Modal>
  )
}

// Read-only templates, each with the same generator used by Draft A Pitch.
function PitchTemplatesDrawer({ artist, onUse, onClose }) {
  const { notify } = useToast()

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text)
      notify('Template copied to clipboard')
    } catch {
      notify('Could not copy. Select the text and copy it manually.', 'error')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close templates" onClick={onClose} className="absolute inset-0 bg-black/60" />
      <aside className="glass relative flex h-full w-full max-w-xl flex-col gap-4 overflow-y-auto p-6">
        <header className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Pitch templates</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-zinc-300 hover:bg-white/10">
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </header>
        <p className="text-xs text-zinc-400">Placeholders in brackets are filled in when you use a template.</p>
        {PITCH_TYPES.map((type) => {
          const pitch = buildPitch(type.value, { ...artist, recipientName: '[Name]', company: '[Brand]' })
          const text = pitch.subject ? `Subject: ${pitch.subject}\n\n${pitch.body}` : pitch.body
          return (
            <section key={type.value} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <h3 className="text-sm font-medium text-white">{type.label}</h3>
              {pitch.subject && <p className="mt-2 text-xs text-zinc-300">Subject: {pitch.subject}</p>}
              <p className="mt-2 text-xs leading-relaxed whitespace-pre-line text-zinc-400">{pitch.body}</p>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => copy(text)} className={BUTTON_GHOST}>
                  <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  Copy
                </button>
                <button type="button" onClick={() => onUse(type.value)} className={BUTTON_GHOST}>
                  <Send className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  Use in Draft A Pitch
                </button>
              </div>
            </section>
          )
        })}
      </aside>
    </div>
  )
}

export default function FindBrands() {
  const navigate = useNavigate()
  const { notify } = useToast()
  const { isDJ } = useAccount()
  const { pressKit } = useMedia()
  const { brandCrm, addBrand, setBrandStatus, deleteBrand } = useNetworking()
  const { featuredBrands } = useAdmin()
  const [statusFilter, setStatusFilter] = useState('All')
  const [isAdding, setIsAdding] = useState(false)
  const [showTemplates, setShowTemplates] = useState(false)

  const artist = useMemo(() => buildArtistProfile({ isDJ, pressKit }), [isDJ, pressKit])

  const visible = useMemo(
    () => (statusFilter === 'All' ? brandCrm : brandCrm.filter((brand) => brand.status === statusFilter)),
    [brandCrm, statusFilter],
  )

  const pitchBrand = (brand) =>
    navigate('/networking/draft-pitch', {
      state: {
        pitchType: 'brand',
        recipient: { name: brand.contactName, email: brand.email, company: brand.brandName, kind: 'brand', id: brand.id },
      },
    })

  const useTemplate = (pitchType) => navigate('/networking/draft-pitch', { state: { pitchType, recipient: {} } })

  const handleAdd = (values) => {
    addBrand(values)
    setIsAdding(false)
    notify(`${values.brandName} added to your CRM`)
  }

  const handleDelete = (brand) => {
    deleteBrand(brand.id)
    notify(`${brand.brandName} removed`, 'info')
  }

  return (
    <>
      <PageHeader
        eyebrow="Networking"
        title="Find Brands"
        description="Track brand leads, follow-ups, and deal value in one CRM. Pitch from here or use a template."
        actions={
          <>
            <button type="button" onClick={() => setShowTemplates(true)} className={BUTTON_GHOST}>
              Pitch templates
            </button>
            <button type="button" onClick={() => setIsAdding(true)} className={BUTTON_PRIMARY}>
              <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Add brand
            </button>
          </>
        }
      />

      <CuratedDirectory title="Featured brands" items={featuredBrands} emptyText="No featured brands yet." />

      <div className="mb-6">
        <Segmented label="Filter by status" options={FILTER_OPTIONS} value={statusFilter} onChange={setStatusFilter} />
      </div>

      <div className="glass overflow-x-auto rounded-2xl">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="border-b border-white/10 text-xs tracking-[0.12em] text-zinc-400 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Brand</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Contact</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Follow-up</th>
              <th className="px-4 py-3 font-medium">Deal value</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((brand) => {
              const overdue = isOverdue(brand.followUpDate) && !CLOSED_STATUSES.includes(brand.status)
              return (
                <tr key={brand.id} className="border-b border-white/5 align-top last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium text-white">{brand.brandName}</p>
                    {brand.instagram && <p className="mt-0.5 text-xs text-zinc-500">{brand.instagram}</p>}
                  </td>
                  <td className="px-4 py-3 text-zinc-300">{brand.category}</td>
                  <td className="px-4 py-3 text-zinc-300">
                    <p>{brand.contactName || '—'}</p>
                    {brand.email && <p className="mt-0.5 text-xs text-zinc-500">{brand.email}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Status for ${brand.brandName}`}
                      value={brand.status}
                      onChange={(event) => setBrandStatus(brand.id, event.target.value)}
                      className={FIELD_INPUT}
                    >
                      {BRAND_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className={`px-4 py-3 ${overdue ? 'font-medium text-rose-300' : 'text-zinc-300'}`}>
                    {brand.followUpDate || '—'}
                    {overdue && <span className="ml-2 text-xs">Overdue</span>}
                  </td>
                  <td className="px-4 py-3 text-zinc-300">
                    {brand.dealValue
                      ? formatMoney(toZar(brand.dealValue, brand.dealCurrency), brand.dealCurrency)
                      : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => pitchBrand(brand)} className={BUTTON_GHOST}>
                        <Send className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        Pitch
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(brand)}
                        aria-label={`Delete ${brand.brandName}`}
                        className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {visible.length === 0 && <p className="p-6 text-sm text-zinc-400">No brands match this filter.</p>}
      </div>

      {isAdding && <AddBrandModal onSubmit={handleAdd} onClose={() => setIsAdding(false)} />}
      {showTemplates && (
        <PitchTemplatesDrawer artist={artist} onUse={useTemplate} onClose={() => setShowTemplates(false)} />
      )}
    </>
  )
}
