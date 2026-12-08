import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Copy, Plus, Search, Send, ShieldCheck, X } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import Segmented from '../../components/Segmented'
import VerifiedBrandCard from '../../components/VerifiedBrandCard'
import VerifiedBrandModal from '../../components/VerifiedBrandModal'
import { useAccount } from '../../context/AccountContext'
import { useAuth } from '../../context/AuthContext'
import { useMedia } from '../../context/MediaContext'
import { useToast } from '../../context/ToastContext'
import { useVerifiedBrands } from '../../hooks/useVerifiedBrands'
import { WORKSPACES } from '../../data/navigation'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../../lib/classes'
import { logError } from '../../lib/sync'
import { PITCH_TYPES, buildArtistProfile, buildPitch } from '../../lib/networking'
import {
  CATEGORY_FILTERS,
  OPPORTUNITY_OPTIONS,
  deleteVerifiedBrand,
  matchesBrandSearch,
  pitchTypeFor,
  saveVerifiedBrand,
  uploadBrandLogo,
} from '../../lib/verifiedBrands'

const CATEGORY_SEGMENTS = CATEGORY_FILTERS.map((filter) => ({ value: filter.label, label: filter.label }))
const RELEVANCE_SEGMENTS = [{ value: 'all', label: 'All' }, ...OPPORTUNITY_OPTIONS]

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

export default function VerifiedBrands() {
  const navigate = useNavigate()
  const { notify } = useToast()
  const { isDJ } = useAccount()
  const { pressKit } = useMedia()
  const { isAdmin, activeWorkspace } = useAuth()
  const { brands, status, reload } = useVerifiedBrands()

  // Admin controls only show in the admin workspace. RLS enforces the same rule on the server.
  const isAdminMode = isAdmin && activeWorkspace === WORKSPACES.ADMIN

  const [query, setQuery] = useState('')
  const [categoryLabel, setCategoryLabel] = useState('All')
  const [relevance, setRelevance] = useState(isDJ ? 'dj_booking' : 'brand_deal')
  const [editor, setEditor] = useState(null) // null when closed, 'new' or a brand object
  const [showTemplates, setShowTemplates] = useState(false)

  const artist = useMemo(() => buildArtistProfile({ isDJ, pressKit }), [isDJ, pressKit])

  const filtered = useMemo(() => {
    const category = CATEGORY_FILTERS.find((filter) => filter.label === categoryLabel)?.category ?? null
    return brands.filter(
      (brand) =>
        (!category || brand.category === category) &&
        (relevance === 'all' || brand.opportunityType === relevance) &&
        matchesBrandSearch(brand, query),
    )
  }, [brands, categoryLabel, relevance, query])

  const spotlight = filtered.filter((brand) => brand.isFeatured)
  const directory = filtered.filter((brand) => !brand.isFeatured)

  const handleSave = async (values, logoFile) => {
    try {
      const logoUrl = logoFile ? await uploadBrandLogo(logoFile, values.id) : values.logoUrl.trim()
      await saveVerifiedBrand({ ...values, logoUrl })
      notify(editor === 'new' ? 'Brand added to the directory' : 'Brand updated')
      reload()
      return true
    } catch (error) {
      logError('save verified brand', error)
      notify(error.message || 'Could not save. Try again.', 'error')
      return false
    }
  }

  const handleDelete = async (id) => {
    try {
      await deleteVerifiedBrand(id)
      notify('Entry removed', 'info')
      reload()
    } catch (error) {
      logError('delete verified brand', error)
      notify('Could not delete the entry. Try again.', 'error')
    }
  }

  const deleteFromModal = async (id) => {
    if (!window.confirm('Delete this entry from the directory? This cannot be undone.')) return
    await handleDelete(id)
    setEditor(null)
  }

  // Hands the brand's contact to Draft A Pitch. Pitch type matches the relationship.
  const pitchBrand = (brand) =>
    navigate('/networking/draft-pitch', {
      state: {
        pitchType: pitchTypeFor(brand),
        recipient: { name: brand.contactName, email: brand.contactEmail, company: brand.name },
      },
    })

  const useTemplate = (pitchType) => navigate('/networking/draft-pitch', { state: { pitchType, recipient: {} } })

  const renderCard = (brand, featured) => (
    <VerifiedBrandCard
      key={brand.id}
      brand={brand}
      featured={featured}
      isAdminMode={isAdminMode}
      onPitch={() => pitchBrand(brand)}
      onEdit={() => setEditor(brand)}
      onDelete={() => handleDelete(brand.id)}
    />
  )

  return (
    <>
      <PageHeader
        eyebrow="Networking"
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            Find Brands
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/[0.06] px-3 py-1 text-[11px] font-medium tracking-[0.12em] text-white uppercase">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              BYOM Exclusive
            </span>
          </span>
        }
        description="A curated directory of verified promoters and brands. Pitch them directly from here."
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setShowTemplates(true)} className={BUTTON_GHOST}>
              Pitch templates
            </button>
            {isAdminMode && (
              <button type="button" onClick={() => setEditor('new')} className={BUTTON_PRIMARY}>
                <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Add Verified Brand / Promoter
              </button>
            )}
          </div>
        }
      />

      <div className="mb-6 flex flex-col gap-4">
        <label className="relative block">
          <span className="sr-only">Search the directory</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" strokeWidth={1.75} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by brand, city, contact or category"
            className={`${FIELD_INPUT} pl-10`}
          />
        </label>
        <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
          <Segmented label="Category" options={CATEGORY_SEGMENTS} value={categoryLabel} onChange={setCategoryLabel} />
          <Segmented label="Relevance" options={RELEVANCE_SEGMENTS} value={relevance} onChange={setRelevance} />
        </div>
      </div>

      {status === 'loading' && <p className="text-sm text-zinc-400">Loading the directory...</p>}

      {status === 'error' && (
        <div className="glass flex flex-col items-start gap-3 rounded-2xl p-5">
          <p className="text-sm text-zinc-300">The directory could not be loaded.</p>
          <button type="button" onClick={reload} className={BUTTON_GHOST}>
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && brands.length === 0 && (
        <p className="glass rounded-2xl p-5 text-sm text-zinc-400">The directory is being curated. Check back soon.</p>
      )}

      {status === 'ready' && brands.length > 0 && filtered.length === 0 && (
        <p className="glass rounded-2xl p-5 text-sm text-zinc-400">No brands match these filters.</p>
      )}

      {spotlight.length > 0 && (
        <section className="mb-8 flex flex-col gap-4" aria-labelledby="featured-spotlight">
          <h2 id="featured-spotlight" className="text-xs font-semibold tracking-[0.14em] text-zinc-300 uppercase">
            Featured spotlight
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{spotlight.map((brand) => renderCard(brand, true))}</div>
        </section>
      )}

      {directory.length > 0 && (
        <section className="flex flex-col gap-4" aria-labelledby="directory-grid">
          <h2 id="directory-grid" className="text-xs font-semibold tracking-[0.14em] text-zinc-300 uppercase">
            Directory
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{directory.map((brand) => renderCard(brand, false))}</div>
        </section>
      )}

      {editor && (
        <VerifiedBrandModal
          brand={editor === 'new' ? null : editor}
          onSave={handleSave}
          onDelete={editor === 'new' ? undefined : deleteFromModal}
          onClose={() => setEditor(null)}
        />
      )}

      {showTemplates && (
        <PitchTemplatesDrawer artist={artist} onUse={useTemplate} onClose={() => setShowTemplates(false)} />
      )}
    </>
  )
}
