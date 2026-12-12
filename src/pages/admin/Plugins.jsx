import { useCallback, useEffect, useRef, useState } from 'react'
import { KeyRound, Plus, Puzzle, Store, Trash2, Upload } from 'lucide-react'
import Modal from '../../components/Modal'
import PageHeader from '../../components/PageHeader'
import { useToast } from '../../context/ToastContext'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'
import {
  PLUGIN_BUNDLE_EXTENSIONS,
  createPluginCard,
  deletePlugin,
  fetchPlugins,
  fetchPurchaseRequests,
  isPluginBundleFile,
  setPluginEnabled,
  uploadPluginBundle,
} from '../../lib/plugins'
import PluginEftSettingsPanel from './PluginEftSettingsPanel'
import PluginPurchaseRequestsPanel from './PluginPurchaseRequestsPanel'
import PluginSerialKeysModal from './PluginSerialKeysModal'
import PluginStorefrontModal from './PluginStorefrontModal'
import PluginUserAccessPanel from './PluginUserAccessPanel'

const PLATFORM_LABELS = { 'desktop-only': 'Desktop only', all: 'All platforms' }
const TABS = [
  { id: 'plugins', label: 'Plugins' },
  { id: 'access', label: 'User Access' },
  { id: 'eft', label: 'EFT Bank Details' },
  { id: 'requests', label: 'Purchase Requests' },
]

function storefrontLabel(plugin) {
  if (plugin.release_status === 'coming_soon') return 'Coming soon'
  if (!plugin.is_published_public) return 'Not published'
  return plugin.pricing_type === 'paid' ? 'Published · Paid' : 'Published · Free'
}

export default function Plugins() {
  const { notify } = useToast()
  const [plugins, setPlugins] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [pending, setPending] = useState(null)
  const [busy, setBusy] = useState(false)
  const [storefrontPlugin, setStorefrontPlugin] = useState(null)
  const [newCard, setNewCard] = useState(null)
  const [keysPlugin, setKeysPlugin] = useState(null)
  const [tab, setTab] = useState('plugins')
  const [pendingRequests, setPendingRequests] = useState(0)
  const fileInput = useRef(null)

  useEffect(() => {
    fetchPurchaseRequests()
      .then((result) => setPendingRequests(result.pending_count ?? 0))
      .catch(() => {})
  }, [])

  const load = useCallback(async () => {
    try {
      setPlugins(await fetchPlugins())
      setLoadError('')
    } catch (error) {
      setLoadError(error.message || 'Plugins could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const handleFile = async (file) => {
    if (!file) return
    if (!isPluginBundleFile(file)) {
      notify(`Choose a ${PLUGIN_BUNDLE_EXTENSIONS.join(' or ')} file.`, 'error')
      return
    }
    setUploading(true)
    try {
      const result = await uploadPluginBundle(file)
      const name = result.plugin?.manifest_json?.name ?? result.plugin?.name ?? 'Plugin'
      notify(result.updated ? `${name} updated to ${result.plugin.version}` : `${name} uploaded`)
      result.warnings?.forEach((warning) => notify(warning, 'error'))
      await load()
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setUploading(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const createCard = async (event) => {
    event.preventDefault()
    setBusy(true)
    try {
      const created = await createPluginCard({ name: newCard.name.trim(), releaseStatus: newCard.releaseStatus })
      setNewCard(null)
      setStorefrontPlugin(created)
      await load()
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const confirmPending = async () => {
    if (!pending) return
    setBusy(true)
    const { action, plugin } = pending
    const name = plugin.manifest_json?.name ?? plugin.name
    try {
      if (action === 'toggle') {
        const enabled = !plugin.is_enabled
        const result = await setPluginEnabled(plugin.id, enabled)
        notify(enabled ? `${name} enabled. Users were notified.` : `${name} disabled`)
        result.warnings?.forEach((warning) => notify(warning, 'error'))
      } else {
        const result = await deletePlugin(plugin.id)
        notify(`${name} deleted`)
        result.warnings?.forEach((warning) => notify(warning, 'error'))
      }
      setPending(null)
      await load()
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const pendingName = pending ? pending.plugin.manifest_json?.name ?? pending.plugin.name : ''

  return (
    <>
      <PageHeader
        eyebrow="Admin Studio"
        title="Plugins"
        description="Upload desktop plugins and enable them for every user. Enabling installs the plugin on desktop apps and sends the B.Y.O.M announcement."
      />

      <nav role="tablist" aria-label="Plugin admin sections" className="mb-6 flex flex-wrap gap-2">
        {TABS.map((item) => {
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm transition ${
                active ? 'border-white/40 bg-white/10 text-white' : 'border-white/10 text-zinc-400 hover:text-white'
              }`}
            >
              {item.label}
              {item.id === 'requests' && pendingRequests > 0 && (
                <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-xs font-medium text-amber-200">{pendingRequests}</span>
              )}
            </button>
          )
        })}
      </nav>

      {tab === 'access' && <PluginUserAccessPanel />}

      {tab === 'eft' && (
        <section className="glass rounded-2xl p-6">
          <h2 className="mb-4 text-sm font-semibold text-white">EFT bank details</h2>
          <PluginEftSettingsPanel />
        </section>
      )}

      {tab === 'requests' && (
        <section className="glass rounded-2xl p-6">
          <PluginPurchaseRequestsPanel onPendingChange={setPendingRequests} />
        </section>
      )}

      {tab === 'plugins' && (
        <>
      <div className="mb-4 flex justify-end">
        <button type="button" className={`${BUTTON_PRIMARY} inline-flex items-center gap-2`} onClick={() => setNewCard({ name: '', releaseStatus: 'coming_soon' })}>
          <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          New Product Card
        </button>
      </div>

      <div
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          handleFile(event.dataTransfer.files?.[0])
        }}
        className={`glass mb-6 flex flex-col items-center gap-3 rounded-2xl border border-dashed p-8 text-center transition ${
          dragging ? 'border-white/60 bg-white/10' : 'border-white/20'
        }`}
      >
        <Upload className="h-6 w-6 text-zinc-300" strokeWidth={1.75} aria-hidden="true" />
        <p className="text-sm text-white">Drag a .byom-plugin file here</p>
        <p className="text-xs text-zinc-400">Uploading a new version of an existing plugin updates it in place.</p>
        <input
          ref={fileInput}
          type="file"
          accept={PLUGIN_BUNDLE_EXTENSIONS.join(',')}
          className="hidden"
          onChange={(event) => handleFile(event.target.files?.[0])}
        />
        <button type="button" className={BUTTON_GHOST} disabled={uploading} onClick={() => fileInput.current?.click()}>
          {uploading ? 'Uploading…' : 'Choose file'}
        </button>
      </div>

      <section className="glass rounded-2xl p-6">
        <h2 className="mb-4 text-sm font-semibold text-white">Installed plugins</h2>
        {loading && <p className="text-sm text-zinc-400">Loading plugins…</p>}
        {!loading && loadError && (
          <p role="alert" className="text-sm text-rose-300">
            {loadError}
          </p>
        )}
        {!loading && !loadError && plugins.length === 0 && (
          <p className="text-sm text-zinc-400">No plugins uploaded yet.</p>
        )}
        {!loading && !loadError && plugins.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs tracking-wide text-zinc-500 uppercase">
                <tr>
                  <th className="px-3 py-2 font-medium">Name</th>
                  <th className="px-3 py-2 font-medium">Version</th>
                  <th className="px-3 py-2 font-medium">Platform</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Storefront</th>
                  <th className="px-3 py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {plugins.map((plugin) => {
                  const manifest = plugin.manifest_json ?? {}
                  const name = manifest.name ?? plugin.slug
                  return (
                    <tr key={plugin.id}>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <Puzzle className="h-4 w-4 shrink-0 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="font-medium text-white">{name}</p>
                            <p className="text-xs text-zinc-500">
                              {plugin.slug} · {manifest.sidebar?.route}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-zinc-300">{plugin.version}</td>
                      <td className="px-3 py-3 text-zinc-300">{PLATFORM_LABELS[manifest.platform] ?? manifest.platform}</td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                            plugin.is_enabled ? 'bg-emerald-400/15 text-emerald-300' : 'bg-white/10 text-zinc-300'
                          }`}
                        >
                          {plugin.is_enabled ? 'Enabled' : 'Disabled'}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs text-zinc-300">{storefrontLabel(plugin)}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center justify-end gap-3">
                          <button type="button" className={`${BUTTON_GHOST} inline-flex items-center gap-1.5`} onClick={() => setStorefrontPlugin(plugin)}>
                            <Store className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            Storefront
                          </button>
                          <button type="button" className={`${BUTTON_GHOST} inline-flex items-center gap-1.5`} onClick={() => setKeysPlugin(plugin)}>
                            <KeyRound className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            Keys
                          </button>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={plugin.is_enabled}
                            aria-label={`${plugin.is_enabled ? 'Disable' : 'Enable'} ${name}`}
                            onClick={() => setPending({ action: 'toggle', plugin })}
                            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50 ${
                              plugin.is_enabled ? 'bg-white' : 'bg-white/15'
                            }`}
                          >
                            <span
                              className={`inline-block h-5 w-5 transform rounded-full bg-zinc-950 transition ${
                                plugin.is_enabled ? 'translate-x-5' : 'translate-x-0.5'
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPending({ action: 'delete', plugin })}
                            aria-label={`Delete ${name}`}
                            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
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
          </div>
        )}
      </section>

      {storefrontPlugin && (
        <PluginStorefrontModal
          plugin={storefrontPlugin}
          onClose={() => setStorefrontPlugin(null)}
          onSaved={() => {
            setStorefrontPlugin(null)
            load()
          }}
        />
      )}

      {keysPlugin && <PluginSerialKeysModal plugin={keysPlugin} onClose={() => setKeysPlugin(null)} />}

      {newCard && (
        <Modal title="New product card" onClose={() => !busy && setNewCard(null)} widthClass="max-w-md">
          <form onSubmit={createCard} className="flex flex-col gap-5">
            <label className="flex flex-col gap-1.5 text-xs tracking-wide text-zinc-500 uppercase">
              Display name
              <input
                required
                maxLength={80}
                value={newCard.name}
                onChange={(event) => setNewCard({ ...newCard, name: event.target.value })}
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none"
                placeholder="e.g. Studio Pro"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs tracking-wide text-zinc-500 uppercase">
              Release status
              <select
                value={newCard.releaseStatus}
                onChange={(event) => setNewCard({ ...newCard, releaseStatus: event.target.value })}
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-white focus:border-white/40 focus:outline-none"
              >
                <option value="coming_soon">Coming soon</option>
                <option value="available">Available now (upload a .byom-plugin later)</option>
              </select>
            </label>
            <div className="flex justify-end gap-3">
              <button type="button" className={BUTTON_GHOST} disabled={busy} onClick={() => setNewCard(null)}>
                Cancel
              </button>
              <button type="submit" className={BUTTON_PRIMARY} disabled={busy}>
                {busy ? 'Creating…' : 'Create card'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {pending && (
        <Modal title={pending.action === 'delete' ? 'Delete plugin' : pending.plugin.is_enabled ? 'Disable plugin' : 'Enable plugin'} onClose={() => !busy && setPending(null)} widthClass="max-w-md">
          <div className="flex flex-col gap-5">
            {pending.action === 'delete' ? (
              <p className="text-sm text-zinc-300">
                Delete <span className="font-medium text-white">{pendingName}</span> and its bundle? Desktop apps that have it installed will remove it on their next sync.
              </p>
            ) : pending.plugin.is_enabled ? (
              <p className="text-sm text-zinc-300">
                Disable <span className="font-medium text-white">{pendingName}</span>? It will be removed from every user&apos;s sidebar.
              </p>
            ) : (
              <p className="text-sm text-zinc-300">
                Enable <span className="font-medium text-white">{pendingName}</span> for all users? It will install on desktop apps, appear in every sidebar, and all approved users will receive a notification from B.Y.O.M.
              </p>
            )}
            <div className="flex justify-end gap-3">
              <button type="button" className={BUTTON_GHOST} disabled={busy} onClick={() => setPending(null)}>
                Cancel
              </button>
              {pending.action === 'delete' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={confirmPending}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/20 px-4 py-2.5 text-sm font-semibold text-rose-100 transition hover:bg-rose-500/30 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {busy ? 'Deleting…' : 'Delete'}
                </button>
              ) : (
                <button type="button" className={BUTTON_PRIMARY} disabled={busy} onClick={confirmPending}>
                  {busy ? 'Saving…' : pending.plugin.is_enabled ? 'Disable' : 'Enable'}
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}
        </>
      )}
    </>
  )
}
