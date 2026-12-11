import { useEffect, useMemo, useState } from 'react'
import { Download, Package, Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import PageHeader from '../../components/PageHeader'
import { useDesktopPlugins } from '../../context/DesktopPluginContext'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'
import { fetchStoreListings, maskSerialKey } from '../../lib/plugins'

const CARD = 'flex flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-6 shadow-xl shadow-black/20 backdrop-blur-xl'
const BYO_DJ_INSIGNIA = '/plugins/byo-dj/byo-dj-insignia.png'
const FALLBACK_INSIGNIA = { 'byo-dj': BYO_DJ_INSIGNIA }

function insigniaFor(slug, url) {
  return url || FALLBACK_INSIGNIA[slug] || ''
}

function PluginArt({ slug, url, name }) {
  const src = insigniaFor(slug, url)
  if (!src) {
    return (
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
        <Package className="h-5 w-5 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />
      </div>
    )
  }
  return <img src={src} alt={`${name} insignia`} className="h-12 w-12 object-contain" />
}

// Lists plugins the user has unlocked, plus the published catalog entries they still need to unlock.
export default function PluginMyPlugins() {
  const { licenses, ownedSlugs, installed, isDesktop, syncing, refresh } = useDesktopPlugins()
  const [catalog, setCatalog] = useState([])
  const [catalogError, setCatalogError] = useState('')

  useEffect(() => {
    fetchStoreListings()
      .then(setCatalog)
      .catch((error) => setCatalogError(error.message || 'The plugin store could not be loaded.'))
  }, [])

  const owned = useMemo(
    () => licenses.filter((row) => row?.license?.status === 'active' && row?.plugin),
    [licenses],
  )
  const installedSlugs = useMemo(() => new Set(installed.map((plugin) => plugin.slug)), [installed])
  const locked = useMemo(
    () => catalog.filter((listing) => !ownedSlugs.has(listing.slug)),
    [catalog, ownedSlugs],
  )

  return (
    <div className="mx-auto w-full max-w-4xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader eyebrow="Plugins" title="My Plugins" description="Plugins linked to your account. Launch them from here or from the sidebar." />
        <div className="flex gap-3 sm:mb-6">
          <Link to="/plugins/install" className={BUTTON_GHOST}>Install New Plugin</Link>
          <Link to="/plugins" className={BUTTON_GHOST}>Browse Plugin Store</Link>
        </div>
      </div>

      {owned.length === 0 && (
        <p className="mb-6 text-sm text-zinc-400">No plugins are unlocked on this account yet.</p>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {owned.map(({ license, plugin }) => {
          const slug = plugin.slug ?? plugin.id
          const isInstalled = installedSlugs.has(slug)
          return (
            <article key={license.id ?? slug} className={CARD}>
              <div className="flex items-start justify-between gap-4">
                <PluginArt slug={slug} name={plugin.name} />
                <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-[11px] tracking-[0.15em] text-emerald-300 uppercase">
                  Active License
                </span>
              </div>
              <h2 className="mt-5 font-['Unbounded'] text-xl text-white">{plugin.name}</h2>
              <p className="mt-1 text-sm text-zinc-400">Version {plugin.version}</p>
              {license.serial_key && (
                <p className="mt-4 font-mono text-sm tracking-wider text-zinc-300">{maskSerialKey(license.serial_key)}</p>
              )}
              <div className="mt-auto pt-6">
                {isDesktop && isInstalled && (
                  <Link to={`/plugins/${slug}`} className={`${BUTTON_PRIMARY} inline-flex w-full items-center justify-center gap-2`}>
                    <Play className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    Launch {plugin.name}
                  </Link>
                )}
                {isDesktop && !isInstalled && (
                  <button type="button" className={`${BUTTON_GHOST} w-full`} onClick={() => refresh()} disabled={syncing}>
                    {syncing ? 'Installing…' : 'Install on this device'}
                  </button>
                )}
                {!isDesktop && (
                  <Link to="/download" className={`${BUTTON_PRIMARY} inline-flex w-full items-center justify-center gap-2`}>
                    <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    Download Desktop App
                  </Link>
                )}
              </div>
            </article>
          )
        })}

        {locked.map((listing) => (
          <article key={listing.id} className={CARD}>
            <div className="flex items-start justify-between gap-4">
              <PluginArt slug={listing.slug} url={listing.insignia_url} name={listing.name} />
              <span className="rounded-full border border-white/10 px-3 py-1 text-[11px] tracking-[0.15em] text-zinc-400 uppercase">
                Locked
              </span>
            </div>
            <h2 className="mt-5 font-['Unbounded'] text-xl text-white">{listing.name}</h2>
            {listing.tagline && <p className="mt-1 text-sm text-zinc-400">{listing.tagline}</p>}
            <div className="mt-auto pt-6">
              <Link to="/plugins/install" className={`${BUTTON_PRIMARY} w-full text-center`}>
                Enter Serial Key to Unlock
              </Link>
            </div>
          </article>
        ))}
      </div>

      {catalogError && <p role="alert" className="mt-6 text-sm text-rose-300">{catalogError}</p>}
    </div>
  )
}
