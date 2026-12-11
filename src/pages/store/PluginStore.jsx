import { useEffect, useState } from 'react'
import { Check, Copy, Download, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import Modal from '../../components/Modal'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'
import {
  claimOrPurchasePlugin,
  fetchPaymentSettings,
  fetchStoreListings,
  submitEftRequest,
  uploadPaymentProof,
} from '../../lib/plugins'

const BYO_DJ_LOGO = '/plugins/byo-dj/byo-dj-logo.png'
const BYO_DJ_INSIGNIA = '/plugins/byo-dj/byo-dj-insignia.png'
const PLATFORM_LABELS = { 'desktop-only': 'Desktop Studio • Windows & macOS', all: 'All platforms' }
const INPUT_CLASS =
  'w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none'
const LABEL_CLASS = 'mb-1.5 block text-xs tracking-[0.2em] text-zinc-500 uppercase'
const PROOF_ACCEPT = 'image/png,image/jpeg,image/webp,application/pdf'

function priceLabel(listing) {
  if (listing.pricing_type !== 'paid') return 'FREE'
  const parts = []
  if (listing.price_zar != null) parts.push(`R${Number(listing.price_zar).toFixed(0)}`)
  if (listing.price_usd != null) parts.push(`$${Number(listing.price_usd).toFixed(0)}`)
  return parts.join(' / ') || 'PAID'
}

function formatPrice(listing, currency) {
  if (currency === 'USD') return `$${Number(listing.price_usd ?? 0).toFixed(2)} USD`
  return `R${Number(listing.price_zar ?? 0).toFixed(2)} ZAR`
}

// Suggests a reference like BYODJ-4829; the buyer can edit it before submitting.
function suggestReference(prefix) {
  const digits = Math.floor(1000 + Math.random() * 9000)
  return `${(prefix || 'BYOM').toUpperCase()}-${digits}`
}

export default function PluginStore() {
  const { currentUser } = useAuth()
  const { notify } = useToast()
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [active, setActive] = useState(null)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [settings, setSettings] = useState(null)
  const [eftListing, setEftListing] = useState(null)
  const [eftForm, setEftForm] = useState({ name: '', email: '', reference: '', currency: 'ZAR' })
  const [proof, setProof] = useState(null)
  const [eftResult, setEftResult] = useState(null)

  useEffect(() => {
    fetchStoreListings()
      .then(setListings)
      .catch((error) => setLoadError(error.message || 'Plugins could not be loaded.'))
      .finally(() => setLoading(false))
    fetchPaymentSettings()
      .then(setSettings)
      .catch(() => setSettings(null))
  }, [])

  const openListing = async (listing) => {
    setActive(listing)
    setResult(null)
    setBusy(true)
    try {
      setResult(await claimOrPurchasePlugin(listing.id))
    } catch (error) {
      notify(error.message, 'error')
      setActive(null)
    } finally {
      setBusy(false)
    }
  }

  // Paid plugins never require sign-in: the buyer submits an EFT request and an admin issues the key.
  const openEft = (listing) => {
    setEftListing(listing)
    setEftResult(null)
    setProof(null)
    setEftForm({
      name: '',
      email: currentUser?.email ?? '',
      reference: suggestReference(settings?.reference_prefix),
      currency: listing.price_zar != null ? 'ZAR' : 'USD',
    })
  }

  const updateEftField = (field) => (event) => setEftForm((form) => ({ ...form, [field]: event.target.value }))

  const submitEft = async (event) => {
    event.preventDefault()
    if (!eftForm.name.trim() || !eftForm.email.trim() || !eftForm.reference.trim()) {
      notify('Enter your name, email and payment reference.', 'error')
      return
    }
    setBusy(true)
    try {
      const proofPath = proof ? await uploadPaymentProof(proof) : null
      const request = await submitEftRequest({
        pluginId: eftListing.id,
        buyerName: eftForm.name.trim(),
        buyerEmail: eftForm.email.trim(),
        paymentReference: eftForm.reference.trim(),
        currency: eftForm.currency,
        proofPath,
      })
      setEftResult(request)
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const copyValue = async (value, label) => {
    try {
      await navigator.clipboard.writeText(value)
      notify(`${label} copied`)
    } catch {
      notify(`Could not copy the ${label.toLowerCase()}`, 'error')
    }
  }

  const close = () => {
    if (!busy) setActive(null)
  }

  const closeEft = () => {
    if (!busy) setEftListing(null)
  }

  return (
    <div className="min-h-screen bg-[#0B0E14] text-zinc-100">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Link to="/" aria-label="BYOM home" className="font-['Unbounded'] text-sm tracking-[0.2em] text-white">
          BYOM
        </Link>
        <nav className="flex items-center gap-6 text-sm text-zinc-400">
          <Link to="/" className="transition hover:text-white">Home</Link>
          <Link to="/plugins" className="text-white">Plugins</Link>
          {currentUser ? (
            <Link to="/" className="transition hover:text-white">Open app</Link>
          ) : (
            <Link to="/login" className="transition hover:text-white">Sign in</Link>
          )}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-24 pt-8">
        <div className="mb-12 max-w-2xl">
          <p className="mb-3 text-xs tracking-[0.25em] text-zinc-500 uppercase">Plugins</p>
          <h1 className="font-['Unbounded'] text-4xl leading-tight text-white sm:text-5xl">Extend your BYOM desktop app.</h1>
          <p className="mt-4 text-base text-zinc-400">
            Desktop plugins install automatically in the BYOM app once your license is active.
          </p>
        </div>

        {loading && <p className="text-sm text-zinc-400">Loading plugins…</p>}
        {!loading && loadError && <p role="alert" className="text-sm text-rose-300">{loadError}</p>}
        {!loading && !loadError && listings.length === 0 && (
          <p className="text-sm text-zinc-400">No plugins are published yet.</p>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          {listings.map((listing) => {
            const highlights = Array.isArray(listing.features) ? listing.features : []
            const isBYODJ = listing.slug === 'byo-dj'
            return (
              <article
                key={listing.id}
                className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-7 shadow-xl shadow-black/20 backdrop-blur-xl"
              >
                <div className="mb-6 flex items-start justify-between gap-4">
                  <img
                    src={listing.logo_url || (isBYODJ ? BYO_DJ_LOGO : '')}
                    alt={`${listing.name} logo`}
                    className="h-14 w-auto max-w-[180px] object-contain"
                  />
                  <img
                    src={listing.insignia_url || (isBYODJ ? BYO_DJ_INSIGNIA : '')}
                    alt=""
                    aria-hidden="true"
                    className="h-12 w-12 object-contain"
                  />
                </div>
                <p className="text-xs tracking-[0.2em] text-zinc-500 uppercase">
                  {PLATFORM_LABELS[listing.platform] ?? listing.platform}
                </p>
                <h2 className="mt-2 font-['Unbounded'] text-2xl text-white">{listing.name}</h2>
                {listing.tagline && <p className="mt-2 text-sm text-zinc-300">{listing.tagline}</p>}
                {listing.description && <p className="mt-3 text-sm leading-relaxed text-zinc-400">{listing.description}</p>}
                {highlights.length > 0 && (
                  <ul className="mt-5 flex flex-col gap-2 text-sm text-zinc-300">
                    {highlights.map((feature) => (
                      <li key={feature} className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-white/70" aria-hidden="true" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-auto flex items-center justify-between gap-4 pt-8">
                  <p className="font-['Unbounded'] text-xl text-white">{priceLabel(listing)}</p>
                  {listing.pricing_type === 'paid' ? (
                    <button type="button" className={BUTTON_PRIMARY} onClick={() => openEft(listing)}>
                      Buy
                    </button>
                  ) : currentUser ? (
                    <button type="button" className={BUTTON_PRIMARY} onClick={() => openListing(listing)}>
                      Free Download
                    </button>
                  ) : (
                    <Link to="/login" className={BUTTON_PRIMARY}>
                      Sign in to get it
                    </Link>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      </main>

      {active && (
        <Modal title={active.name} onClose={close} widthClass="max-w-lg">
          {busy && !result && <p className="text-sm text-zinc-400">Preparing your download…</p>}
          {result && (
            <div className="flex flex-col gap-5">
              {result.download ? (
                <a href={result.download.url} className={`${BUTTON_PRIMARY} inline-flex items-center justify-center gap-2`} download>
                  <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  Download .byom-plugin
                </a>
              ) : (
                <p className="text-sm text-zinc-300">{result.message}</p>
              )}
              <p className="flex items-center gap-2 text-xs text-zinc-500">
                <ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Download links expire after 5 minutes. Reopen this page to get a fresh link.
              </p>
            </div>
          )}
        </Modal>
      )}

      {eftListing && (
        <Modal title={`${eftListing.name}: EFT payment`} onClose={closeEft} widthClass="max-w-xl">
          {eftResult ? (
            <div className="flex flex-col gap-5">
              <div className="flex items-center gap-3 text-white">
                <Check className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                <p className="text-sm">Your payment request has been received.</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                <p className={LABEL_CLASS}>Payment reference</p>
                <p className="font-mono text-lg tracking-wider text-white">{eftResult.payment_reference}</p>
                <p className="mt-3 text-xs leading-relaxed text-zinc-400">
                  An admin will confirm your EFT. Your serial key is then emailed to {eftForm.email} and appears under Plugins in your
                  BYOM account.
                </p>
              </div>
              <button type="button" className={BUTTON_GHOST} onClick={() => setEftListing(null)}>
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={submitEft} className="flex flex-col gap-5">
              <div className="flex items-center justify-between gap-4">
                <p className="font-['Unbounded'] text-xl text-white">{formatPrice(eftListing, eftForm.currency)}</p>
                <img
                  src={eftListing.insignia_url || (eftListing.slug === 'byo-dj' ? BYO_DJ_INSIGNIA : '')}
                  alt=""
                  aria-hidden="true"
                  className="h-10 w-10 object-contain"
                />
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                <p className={LABEL_CLASS}>Bank / EFT details</p>
                {settings?.bank_name ? (
                  <dl className="flex flex-col gap-2 text-sm">
                    {[
                      ['Bank', settings.bank_name],
                      ['Account holder', settings.account_holder],
                      ['Account number', settings.account_number],
                      ['Branch code', settings.branch_code],
                      ['Account type', settings.account_type],
                      ['Reference', eftForm.reference],
                    ]
                      .filter(([, value]) => value)
                      .map(([label, value]) => (
                        <div key={label} className="flex items-center justify-between gap-3">
                          <dt className="text-zinc-500">{label}</dt>
                          <dd className="flex items-center gap-2 font-mono text-zinc-100">
                            {value}
                            <button
                              type="button"
                              onClick={() => copyValue(value, label)}
                              aria-label={`Copy ${label}`}
                              className="rounded-md p-1 text-zinc-400 transition hover:text-white"
                            >
                              <Copy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            </button>
                          </dd>
                        </div>
                      ))}
                  </dl>
                ) : (
                  <p className="text-sm text-zinc-400">Payment details have not been published yet. Please check back soon.</p>
                )}
                {settings?.instructions && <p className="mt-3 text-xs leading-relaxed text-zinc-400">{settings.instructions}</p>}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="eft-name" className={LABEL_CLASS}>Full name</label>
                  <input id="eft-name" className={INPUT_CLASS} value={eftForm.name} onChange={updateEftField('name')} required maxLength={120} />
                </div>
                <div>
                  <label htmlFor="eft-email" className={LABEL_CLASS}>Email address</label>
                  <input id="eft-email" type="email" className={INPUT_CLASS} value={eftForm.email} onChange={updateEftField('email')} required />
                </div>
                <div>
                  <label htmlFor="eft-reference" className={LABEL_CLASS}>Payment reference</label>
                  <input
                    id="eft-reference"
                    className={`${INPUT_CLASS} font-mono uppercase`}
                    value={eftForm.reference}
                    onChange={updateEftField('reference')}
                    required
                    maxLength={40}
                  />
                </div>
                {eftListing.price_zar != null && eftListing.price_usd != null && (
                  <div>
                    <label htmlFor="eft-currency" className={LABEL_CLASS}>Currency</label>
                    <select id="eft-currency" className={INPUT_CLASS} value={eftForm.currency} onChange={updateEftField('currency')}>
                      <option value="ZAR">ZAR</option>
                      <option value="USD">USD</option>
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="eft-proof" className={LABEL_CLASS}>Proof of payment (optional)</label>
                <input
                  id="eft-proof"
                  type="file"
                  accept={PROOF_ACCEPT}
                  onChange={(event) => setProof(event.target.files?.[0] ?? null)}
                  className="w-full text-sm text-zinc-400 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-zinc-200"
                />
              </div>

              <button type="submit" className={BUTTON_PRIMARY} disabled={busy || !settings?.bank_name}>
                {busy ? 'Submitting…' : 'Submit EFT Payment Request'}
              </button>
            </form>
          )}
        </Modal>
      )}
    </div>
  )
}
