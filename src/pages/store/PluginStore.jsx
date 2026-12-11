import { useEffect, useState } from 'react'
import { Download, KeyRound, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import Modal from '../../components/Modal'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'
import { activatePluginKey, claimOrPurchasePlugin, fetchStoreListings } from '../../lib/plugins'

const BYO_DJ_LOGO = '/plugins/byo-dj/byo-dj-logo.png'
const BYO_DJ_INSIGNIA = '/plugins/byo-dj/byo-dj-insignia.png'
const PLATFORM_LABELS = { 'desktop-only': 'Desktop Studio • Windows & macOS', all: 'All platforms' }

function priceLabel(listing) {
  if (listing.pricing_type !== 'paid') return 'FREE'
  const parts = []
  if (listing.price_zar != null) parts.push(`R${Number(listing.price_zar).toFixed(0)}`)
  if (listing.price_usd != null) parts.push(`$${Number(listing.price_usd).toFixed(0)}`)
  return parts.join(' / ') || 'PAID'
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
  const [serialKey, setSerialKey] = useState('')

  useEffect(() => {
    fetchStoreListings()
      .then(setListings)
      .catch((error) => setLoadError(error.message || 'Plugins could not be loaded.'))
      .finally(() => setLoading(false))
  }, [])

  const openListing = async (listing) => {
    setActive(listing)
    setResult(null)
    setSerialKey('')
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

  const activate = async (event) => {
    event.preventDefault()
    if (!serialKey.trim()) return
    setBusy(true)
    try {
      setResult(await activatePluginKey(serialKey, active?.id))
      notify('Serial key activated')
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const close = () => {
    if (!busy) setActive(null)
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
                  {currentUser ? (
                    <button type="button" className={BUTTON_PRIMARY} onClick={() => openListing(listing)}>
                      {listing.pricing_type === 'paid' ? 'Buy License & Download' : 'Free Download'}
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
          {busy && !result && <p className="text-sm text-zinc-400">Preparing your license…</p>}
          {result && (
            <div className="flex flex-col gap-5">
              {result.status === 'active' && result.license?.serial_key && (
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                  <p className="text-xs tracking-[0.2em] text-zinc-500 uppercase">Serial key</p>
                  <p className="mt-2 font-mono text-lg tracking-wider text-white">{result.license.serial_key}</p>
                </div>
              )}
              {result.status === 'pending' && <p className="text-sm text-zinc-300">{result.message}</p>}
              {result.download && (
                <a href={result.download.url} className={`${BUTTON_PRIMARY} inline-flex items-center justify-center gap-2`} download>
                  <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  Download .byom-plugin
                </a>
              )}
              <p className="flex items-center gap-2 text-xs text-zinc-500">
                <ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Download links expire after 5 minutes. Reopen this page to get a fresh link.
              </p>
            </div>
          )}
          {result?.status !== 'active' && active.pricing_type === 'paid' && (
            <form onSubmit={activate} className="mt-6 flex flex-col gap-3 border-t border-white/10 pt-5">
              <label htmlFor="serial-key" className="flex items-center gap-2 text-xs tracking-[0.2em] text-zinc-500 uppercase">
                <KeyRound className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Have a serial key?
              </label>
              <div className="flex gap-3">
                <input
                  id="serial-key"
                  value={serialKey}
                  onChange={(event) => setSerialKey(event.target.value)}
                  placeholder="BYODJ-XXXX-XXXX-XXXX-XXXX"
                  className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 font-mono text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none"
                />
                <button type="submit" className={BUTTON_GHOST} disabled={busy || !serialKey.trim()}>
                  Activate
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </div>
  )
}
