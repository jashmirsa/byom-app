import { useEffect, useState } from 'react'
import { Copy } from 'lucide-react'
import Modal from '../../components/Modal'
import { useToast } from '../../context/ToastContext'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'
import { confirmPluginOrder, fetchPluginLicenses, generatePluginKeys, revokePluginKey } from '../../lib/plugins'

const STATUS_STYLES = {
  available: 'bg-white/10 text-zinc-300',
  pending: 'bg-amber-400/15 text-amber-300',
  active: 'bg-emerald-400/15 text-emerald-300',
  revoked: 'bg-rose-500/15 text-rose-300',
}

export default function PluginSerialKeysModal({ plugin, onClose }) {
  const { notify } = useToast()
  const [licenses, setLicenses] = useState([])
  const [loading, setLoading] = useState(true)
  const [count, setCount] = useState(1)
  const [busyId, setBusyId] = useState('')
  const [generating, setGenerating] = useState(false)

  const load = async () => {
    try {
      setLicenses(await fetchPluginLicenses(plugin.id))
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plugin.id])

  const generate = async (event) => {
    event.preventDefault()
    setGenerating(true)
    try {
      const keys = await generatePluginKeys(plugin.id, Number(count))
      notify(`${keys.length} serial key${keys.length === 1 ? '' : 's'} generated`)
      await load()
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setGenerating(false)
    }
  }

  const copy = async (key) => {
    try {
      await navigator.clipboard.writeText(key)
      notify('Serial key copied')
    } catch {
      notify('Could not copy the key', 'error')
    }
  }

  const act = async (licenseId, action) => {
    setBusyId(licenseId)
    try {
      if (action === 'confirm') await confirmPluginOrder(licenseId)
      else await revokePluginKey(licenseId)
      notify(action === 'confirm' ? 'Order confirmed and key issued' : 'Key revoked')
      await load()
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setBusyId('')
    }
  }

  const ownerLabel = (license) => license.buyer_email || (license.owner_user_id ? 'Activated by user' : '—')

  return (
    <Modal title={`Serial keys · ${plugin.manifest_json?.name ?? plugin.name}`} onClose={onClose} widthClass="max-w-3xl">
      <div className="flex flex-col gap-5">
        <form onSubmit={generate} className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5 text-xs tracking-wide text-zinc-500 uppercase">
            Quantity
            <input
              type="number"
              min="1"
              max="100"
              value={count}
              onChange={(event) => setCount(event.target.value)}
              className="w-24 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </label>
          <button type="submit" className={BUTTON_PRIMARY} disabled={generating || Number(count) < 1 || Number(count) > 100}>
            {generating ? 'Generating…' : 'Generate keys'}
          </button>
        </form>

        {loading && <p className="text-sm text-zinc-400">Loading keys…</p>}
        {!loading && licenses.length === 0 && <p className="text-sm text-zinc-400">No serial keys yet.</p>}
        {!loading && licenses.length > 0 && (
          <div className="max-h-[50dvh] overflow-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="sticky top-0 bg-[#11151E] text-xs tracking-wide text-zinc-500 uppercase">
                <tr>
                  <th className="px-3 py-2 font-medium">Serial key</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Buyer / owner</th>
                  <th className="px-3 py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {licenses.map((license) => (
                  <tr key={license.id}>
                    <td className="px-3 py-2.5 font-mono text-xs text-white">{license.serial_key ?? 'Issued on confirmation'}</td>
                    <td className="px-3 py-2.5">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[license.status] ?? ''}`}>
                        {license.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-zinc-300">{ownerLabel(license)}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-2">
                        {license.serial_key && (
                          <button
                            type="button"
                            onClick={() => copy(license.serial_key)}
                            aria-label={`Copy ${license.serial_key}`}
                            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
                          >
                            <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        )}
                        {license.status === 'pending' && (
                          <button type="button" className={BUTTON_GHOST} disabled={busyId === license.id} onClick={() => act(license.id, 'confirm')}>
                            Confirm payment
                          </button>
                        )}
                        {license.status !== 'revoked' && (
                          <button type="button" className={BUTTON_GHOST} disabled={busyId === license.id} onClick={() => act(license.id, 'revoke')}>
                            Revoke
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Modal>
  )
}
