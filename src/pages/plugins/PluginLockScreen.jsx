import { useState } from 'react'
import { KeyRound, Lock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useDesktopPlugins } from '../../context/DesktopPluginContext'
import { useToast } from '../../context/ToastContext'
import { BUTTON_PRIMARY } from '../../lib/classes'
import { activatePluginKey, formatSerialKeyInput, isCompleteSerialKey } from '../../lib/plugins'

const BYO_DJ_LOGO = '/plugins/byo-dj/byo-dj-logo.png'

// Shown in place of BYO DJ until the signed-in user holds an active license for it.
export default function PluginLockScreen({ pluginId, pluginName }) {
  const { notify } = useToast()
  const { refresh, refreshLicenses, isDesktop } = useDesktopPlugins()
  const [serialKey, setSerialKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const unlock = async (event) => {
    event.preventDefault()
    if (!isCompleteSerialKey(serialKey)) {
      setError('Enter a full key in the format BYODJ-XXXX-XXXX-XXXX-XXXX.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await activatePluginKey(serialKey, pluginId)
      await refreshLicenses()
      if (isDesktop) await refresh()
      notify(`${pluginName} unlocked`)
    } catch (err) {
      setError(err.message || 'That key could not be activated.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-[70vh] w-full flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-8 text-center shadow-xl shadow-black/20 backdrop-blur-xl">
        <img src={BYO_DJ_LOGO} alt={pluginName} className="mx-auto h-12 w-auto object-contain" />
        <div className="mx-auto mt-6 flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04]">
          <Lock className="h-4 w-4 text-zinc-300" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <h2 className="mt-4 font-['Unbounded'] text-xl text-white">Activate {pluginName}</h2>
        <p className="mt-2 text-sm text-zinc-400">
          Enter the serial key from your license to unlock the decks, waveforms and USB export.
        </p>

        <form onSubmit={unlock} className="mt-6 flex flex-col gap-3 text-left">
          <label htmlFor="plugin-serial-key" className="flex items-center gap-2 text-xs tracking-[0.2em] text-zinc-500 uppercase">
            <KeyRound className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Enter Serial Key
          </label>
          <input
            id="plugin-serial-key"
            value={serialKey}
            onChange={(event) => setSerialKey(formatSerialKeyInput(event.target.value))}
            placeholder="BYODJ-XXXX-XXXX-XXXX-XXXX"
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 font-mono text-sm tracking-wider text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none"
          />
          {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
          <button type="submit" className={`${BUTTON_PRIMARY} w-full`} disabled={busy}>
            {busy ? 'Unlocking…' : 'Unlock'}
          </button>
        </form>

        <Link to="/plugins" className="mt-6 inline-block text-sm text-zinc-400 transition hover:text-white">
          Get a License on BYOM
        </Link>
      </div>
    </div>
  )
}
