import { useEffect, useState } from 'react'
import { Download, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import Modal from '../../components/Modal'
import PluginEftModal from '../../components/PluginEftModal'
import PluginProductCard from '../../components/PluginProductCard'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { BUTTON_PRIMARY } from '../../lib/classes'
import { claimOrPurchasePlugin, fetchPaymentSettings, fetchStoreListings } from '../../lib/plugins'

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

  useEffect(() => {
    fetchStoreListings()
      .then((rows) => setListings(rows.filter((row) => row.is_published_public)))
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
          {listings.map((listing) => (
            <PluginProductCard key={listing.id} listing={listing} className="h-full">
              {listing.pricing_type === 'paid' ? (
                <div className="flex items-center justify-end">
                  <button type="button" className={BUTTON_PRIMARY} onClick={() => setEftListing(listing)}>
                    Buy
                  </button>
                </div>
              ) : currentUser ? (
                <div className="flex items-center justify-end">
                  <button type="button" className={BUTTON_PRIMARY} onClick={() => openListing(listing)}>
                    Free Download
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-end">
                  <Link to="/login" className={BUTTON_PRIMARY}>
                    Sign in to get it
                  </Link>
                </div>
              )}
            </PluginProductCard>
          ))}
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
        <PluginEftModal
          listing={eftListing}
          settings={settings}
          currentEmail={currentUser?.email ?? ''}
          onClose={() => setEftListing(null)}
        />
      )}
    </div>
  )
}
