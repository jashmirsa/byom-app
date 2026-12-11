import { useEffect, useMemo, useState } from 'react'
import { Download, Play, Puzzle, Ticket } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import Modal from '../../components/Modal'
import PageHeader from '../../components/PageHeader'
import PluginEftModal from '../../components/PluginEftModal'
import PluginProductCard, { BYO_DJ_INSIGNIA, PLATFORM_LABELS, insigniaFor, logoFor, priceLabel } from '../../components/PluginProductCard'
import { useAuth } from '../../context/AuthContext'
import { useDesktopPlugins } from '../../context/DesktopPluginContext'
import { useToast } from '../../context/ToastContext'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'
import {
  activatePluginKey,
  claimOrPurchasePlugin,
  fetchPaymentSettings,
  fetchStoreListings,
  formatSerialKeyInput,
  isCompleteSerialKey,
  maskSerialKey,
} from '../../lib/plugins'

const PILL = 'rounded-full border border-white/10 px-3 py-1 text-[11px] tracking-[0.15em] uppercase'
const INPUT_CLASS =
  'w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 font-mono text-sm tracking-wider text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none'
const FILTERS = [
  { id: 'all', label: 'All Plugins' },
  { id: 'owned', label: 'Owned & Unlocked' },
  { id: 'pending', label: 'Pending Approval' },
]

// Matches a deep-link value against a listing by id or slug.
function findListing(listings, value) {
  if (!value) return null
  return listings.find((listing) => listing.id === value || listing.slug === value) ?? null
}

function UnlockModal({ listings, initialPlugin, initialKey, onClose, onUnlocked }) {
  const { notify } = useToast()
  const [pluginId, setPluginId] = useState(initialPlugin?.id ?? '')
  const [serialKey, setSerialKey] = useState(() => formatSerialKeyInput(initialKey ?? ''))
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    if (!isCompleteSerialKey(serialKey)) return
    setBusy(true)
    try {
      const result = await activatePluginKey(serialKey, pluginId || undefined)
      notify(`${result.plugin?.name ?? 'Plugin'} unlocked`)
      onUnlocked()
    } catch (error) {
      notify(error.message || 'Activation failed.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="Unlock a plugin" onClose={() => !busy && onClose()} widthClass="max-w-md">
      <form onSubmit={submit} className="flex flex-col gap-5">
        <p className="text-sm text-zinc-400">
          Enter the serial key from your purchase. Once unlocked, the plugin installs automatically in your desktop app.
        </p>
        {!initialPlugin && (
          <div>
            <label htmlFor="unlock-plugin" className="mb-1.5 block text-xs tracking-[0.2em] text-zinc-500 uppercase">Plugin</label>
            <select id="unlock-plugin" className={INPUT_CLASS} value={pluginId} onChange={(event) => setPluginId(event.target.value)}>
              <option value="">Detect from key</option>
              {listings.map((listing) => (
                <option key={listing.id} value={listing.id}>{listing.name}</option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label htmlFor="unlock-key" className="mb-1.5 block text-xs tracking-[0.2em] text-zinc-500 uppercase">Serial key</label>
          <input
            id="unlock-key"
            className={INPUT_CLASS}
            value={serialKey}
            onChange={(event) => setSerialKey(formatSerialKeyInput(event.target.value))}
            placeholder="BYODJ-XXXX-XXXX-XXXX-XXXX"
            autoComplete="off"
            spellCheck={false}
            required
          />
        </div>
        <button type="submit" className={BUTTON_PRIMARY} disabled={busy || !isCompleteSerialKey(serialKey)}>
          {busy ? 'Unlocking…' : 'Unlock Plugin'}
        </button>
      </form>
    </Modal>
  )
}

// PlayStation Store-style hub. Shows every published plugin with state-aware actions; installs happen in the desktop app automatically.
export default function PluginHub() {
  const { currentUser } = useAuth()
  const { licenses, installed, isDesktop, syncing, refresh, refreshLicenses } = useDesktopPlugins()
  const { notify } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [listings, setListings] = useState([])
  const [settings, setSettings] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [filter, setFilter] = useState('all')
  const [eftListing, setEftListing] = useState(null)
  const [unlock, setUnlock] = useState(null)
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    fetchStoreListings()
      .then(setListings)
      .catch((error) => setLoadError(error.message || 'The plugin store could not be loaded.'))
    fetchPaymentSettings()
      .then(setSettings)
      .catch(() => setSettings(null))
  }, [])

  // Deep link: /plugins/hub?unlock=<plugin id or slug>&key=<serial key>. Opens the unlock modal with the key pre-filled.
  const unlockParam = searchParams.get('unlock')
  const keyParam = searchParams.get('key')
  useEffect(() => {
    if (!unlockParam && !keyParam) return
    if (listings.length === 0 && unlockParam) return
    setUnlock({ plugin: findListing(listings, unlockParam), key: keyParam ?? '' })
  }, [unlockParam, keyParam, listings])

  const closeUnlock = () => {
    setUnlock(null)
    if (unlockParam || keyParam) setSearchParams({}, { replace: true })
  }

  const afterUnlock = async () => {
    closeUnlock()
    await refreshLicenses()
    if (isDesktop) await refresh()
  }

  // Each plugin gets a state: owned (active), pending (EFT awaiting approval), key ready (issued but not activated), or not owned.
  const entries = useMemo(() => {
    const byPlugin = new Map()
    licenses.forEach((row) => {
      if (!row?.plugin) return
      const pluginId = row.plugin.id
      const current = byPlugin.get(pluginId)
      const rank = { active: 3, available: 2, pending: 1 }
      if (!current || (rank[row.license?.status] ?? 0) > (rank[current.license?.status] ?? 0)) {
        byPlugin.set(pluginId, row)
      }
    })
    return listings.map((listing) => {
      const row = byPlugin.get(listing.id)
      const status = row?.license?.status
      const state = status === 'active' ? 'owned' : status === 'pending' ? 'pending' : status === 'available' ? 'ready' : 'none'
      return { listing, license: row?.license ?? null, state }
    })
  }, [listings, licenses])

  const visible = entries.filter((entry) => {
    if (filter === 'owned') return entry.state === 'owned'
    if (filter === 'pending') return entry.state === 'pending'
    return true
  })

  const hero = listings.find((listing) => listing.slug === 'byo-dj') ?? null
  const heroEntry = entries.find((entry) => entry.listing.id === hero?.id)
  const installedSlugs = new Set(installed.map((plugin) => plugin.slug))

  const claimFree = async (listing) => {
    setBusyId(listing.id)
    try {
      await claimOrPurchasePlugin(listing.id, currentUser?.email)
      notify(`${listing.name} added to your account`)
      await refreshLicenses()
      if (isDesktop) await refresh()
    } catch (error) {
      notify(error.message || 'Could not add this plugin.', 'error')
    } finally {
      setBusyId('')
    }
  }

  const renderActions = (entry) => {
    const { listing, state } = entry
    if (state === 'owned') {
      if (!isDesktop) {
        return (
          <Link to="/download" className={`${BUTTON_PRIMARY} inline-flex w-full items-center justify-center gap-2`}>
            <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Open in Desktop App
          </Link>
        )
      }
      if (installedSlugs.has(listing.slug)) {
        return (
          <Link to={`/plugins/${encodeURIComponent(listing.slug)}`} className={`${BUTTON_PRIMARY} inline-flex w-full items-center justify-center gap-2`}>
            <Play className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Launch Plugin
          </Link>
        )
      }
      return (
        <button type="button" className={`${BUTTON_GHOST} w-full`} onClick={() => refresh()} disabled={syncing}>
          {syncing ? 'Installing…' : 'Install on this device'}
        </button>
      )
    }
    if (state === 'pending' || state === 'ready') {
      return (
        <button
          type="button"
          className={`${BUTTON_PRIMARY} w-full`}
          onClick={() => setUnlock({ plugin: listing, key: state === 'ready' ? entry.license?.serial_key ?? '' : '' })}
        >
          Enter Serial Key
        </button>
      )
    }
    return (
      <div className="flex flex-col gap-3">
        {listing.pricing_type === 'paid' ? (
          <button type="button" className={`${BUTTON_PRIMARY} w-full`} onClick={() => setEftListing(listing)}>
            Buy Now (EFT)
          </button>
        ) : (
          <button type="button" className={`${BUTTON_PRIMARY} w-full`} disabled={busyId === listing.id} onClick={() => claimFree(listing)}>
            {busyId === listing.id ? 'Adding…' : 'Get Free Plugin'}
          </button>
        )}
        <button type="button" className={`${BUTTON_GHOST} w-full`} onClick={() => setUnlock({ plugin: listing, key: '' })}>
          Have a Serial Key? Unlock
        </button>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-5xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader eyebrow="Plugins" title="Plugin Hub" description="Plugins published by BYOM. Unlock with a serial key and they install in your desktop app automatically." />
        <div className="flex gap-3 sm:mb-6">
          <button type="button" className={BUTTON_GHOST} onClick={() => setUnlock({ plugin: null, key: '' })}>
            <Ticket className="mr-2 inline h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Have a Serial Key? Unlock
          </button>
          <Link to="/plugins" className={BUTTON_GHOST}>Browse Plugin Store</Link>
        </div>
      </div>

      {hero && (
        <section className="relative mb-10 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] p-8 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-10">
          <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
            <div className="flex max-w-xl flex-col gap-4">
              <p className="text-xs tracking-[0.25em] text-zinc-500 uppercase">Featured • {PLATFORM_LABELS[hero.platform] ?? hero.platform}</p>
              <img src={logoFor(hero)} alt={`${hero.name} logo`} className="h-14 w-auto max-w-[220px] object-contain" />
              {hero.tagline && <p className="text-base text-zinc-300">{hero.tagline}</p>}
              {Array.isArray(hero.features) && hero.features.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {hero.features.map((feature) => (
                    <li key={feature} className={`${PILL} text-zinc-300`}>{feature}</li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex w-full flex-col items-stretch gap-4 md:w-64">
              <img src={insigniaFor(hero) || BYO_DJ_INSIGNIA} alt="" aria-hidden="true" className="mx-auto h-24 w-24 object-contain" />
              <p className="text-center font-['Unbounded'] text-2xl text-white">{priceLabel(hero)}</p>
              {heroEntry && renderActions(heroEntry)}
            </div>
          </div>
        </section>
      )}

      <div role="tablist" aria-label="Plugin filters" className="mb-6 flex flex-wrap gap-2">
        {FILTERS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={filter === tab.id}
            onClick={() => setFilter(tab.id)}
            className={`rounded-full border px-4 py-1.5 text-sm transition ${
              filter === tab.id ? 'border-white/30 bg-white/10 text-white' : 'border-white/10 text-zinc-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loadError && <p role="alert" className="mb-6 text-sm text-rose-300">{loadError}</p>}
      {!loadError && visible.length === 0 && (
        <p className="text-sm text-zinc-400">
          {filter === 'owned' ? 'No plugins are unlocked on this account yet.' : filter === 'pending' ? 'No purchases are awaiting approval.' : 'No plugins are published yet.'}
        </p>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {visible.map((entry) => {
          const { listing, license } = entry
          return (
            <PluginProductCard key={listing.id} listing={listing} state={entry.state}>
              {entry.state === 'owned' && license?.serial_key && (
                <p className="font-mono text-sm tracking-wider text-zinc-400">{maskSerialKey(license.serial_key)}</p>
              )}
              {entry.state === 'pending' && (
                <p className="text-sm text-zinc-400">Your EFT payment is being reviewed. Your serial key appears here once approved.</p>
              )}
              {renderActions(entry)}
            </PluginProductCard>
          )
        })}
      </div>

      {unlock && (
        <UnlockModal
          listings={listings}
          initialPlugin={unlock.plugin}
          initialKey={unlock.key}
          onClose={closeUnlock}
          onUnlocked={afterUnlock}
        />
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
