import { useState } from 'react'
import { KeyRound, Package, Upload } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '../../components/PageHeader'
import { useDesktopPlugins } from '../../context/DesktopPluginContext'
import { useToast } from '../../context/ToastContext'
import { BUTTON_PRIMARY } from '../../lib/classes'
import { installDesktopPlugin } from '../../lib/desktopPlugins'
import {
  activatePluginKey,
  formatSerialKeyInput,
  isCompleteSerialKey,
  isPluginBundleFile,
  sha256Hex,
} from '../../lib/plugins'

const CARD = 'rounded-2xl border border-white/10 bg-white/[0.04] p-6 shadow-xl shadow-black/20 backdrop-blur-xl'

// Activates a serial key, then installs the plugin on this device and opens it.
export default function PluginInstall() {
  const navigate = useNavigate()
  const { notify } = useToast()
  const { isDesktop, licenses, refresh, refreshLicenses } = useDesktopPlugins()
  const readyKeys = licenses.filter((row) => row?.license?.status === 'available' && row?.license?.serial_key && row?.plugin)
  const [file, setFile] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [serialKey, setSerialKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const chooseFile = (candidate) => {
    if (!candidate) return
    if (!isPluginBundleFile(candidate)) {
      setError('Choose a .byom-plugin or .zip plugin package.')
      return
    }
    setError('')
    setFile(candidate)
  }

  const onDrop = (event) => {
    event.preventDefault()
    setDragging(false)
    chooseFile(event.dataTransfer.files?.[0])
  }

  const activateAndInstall = async (event) => {
    event.preventDefault()
    if (!isCompleteSerialKey(serialKey)) {
      setError('Enter a full key in the format BYODJ-XXXX-XXXX-XXXX-XXXX.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await activatePluginKey(serialKey, undefined)
      const plugin = result.plugin
      if (!plugin?.slug) throw new Error('The key did not return a plugin.')

      if (!isDesktop) {
        await refreshLicenses()
        notify(`${plugin.name} is licensed. Open the BYOM desktop app to install it.`)
        navigate('/plugins/my-plugins')
        return
      }

      if (file) {
        // A dropped package must match the build the license points to.
        const bytes = new Uint8Array(await file.arrayBuffer())
        const digest = await sha256Hex(bytes)
        if (digest !== result.download?.sha256_hash) {
          throw new Error('This package does not match your licensed build. Use the download from your account.')
        }
        await installDesktopPlugin({
          entry: { slug: plugin.slug, version: plugin.version, sha256_hash: digest },
          bytes,
        })
      }

      await refreshLicenses()
      await refresh()
      notify(`${plugin.name} installed`)
      navigate(`/plugins/${plugin.slug}`)
    } catch (err) {
      setError(err.message || 'Activation failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl">
      <PageHeader
        eyebrow="Plugins"
        title="Install New Plugin"
        description="Add a plugin package, then activate it with the serial key from your license."
      />

      {!isDesktop && (
        <p className="mb-6 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-zinc-300">
          Activation works here. Plugins install in the BYOM desktop app.
        </p>
      )}

      <div className="flex flex-col gap-6">
        <section className={CARD}>
          <p className="text-xs tracking-[0.2em] text-zinc-500 uppercase">Step 1 · Plugin package</p>
          <p className="mt-2 text-sm text-zinc-400">
            Drop your downloaded .byom-plugin here, or skip this step to let the desktop app download it after activation.
          </p>
          <label
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-8 text-center transition ${
              dragging ? 'border-white/50 bg-white/[0.08]' : 'border-white/15 bg-white/[0.02] hover:border-white/30'
            }`}
          >
            <Upload className="h-5 w-5 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />
            <span className="text-sm text-zinc-300">{file ? file.name : 'Drag a .byom-plugin here or browse'}</span>
            <span className="text-xs text-zinc-500">.byom-plugin or .zip, up to 50 MB</span>
            <input
              type="file"
              accept=".byom-plugin,.zip"
              className="sr-only"
              onChange={(event) => chooseFile(event.target.files?.[0])}
            />
          </label>
          {file && (
            <button type="button" className="mt-3 inline-flex items-center gap-2 text-xs text-zinc-400 hover:text-white" onClick={() => setFile(null)}>
              <Package className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Remove package
            </button>
          )}
        </section>

        <section className={CARD}>
          <p className="text-xs tracking-[0.2em] text-zinc-500 uppercase">Step 2 · Serial key activation</p>
          <form onSubmit={activateAndInstall} className="mt-4 flex flex-col gap-4">
            {readyKeys.length > 0 && (
              <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <p className="text-xs tracking-[0.15em] text-zinc-500 uppercase">Ready to activate</p>
                {readyKeys.map(({ license, plugin }) => (
                  <button
                    key={license.id}
                    type="button"
                    onClick={() => setSerialKey(formatSerialKeyInput(license.serial_key))}
                    className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-white/[0.06]"
                  >
                    <span className="text-sm text-zinc-200">{plugin.name}</span>
                    <span className="font-mono text-xs tracking-wider text-zinc-400">{license.serial_key}</span>
                  </button>
                ))}
              </div>
            )}
            <label htmlFor="install-serial-key" className="flex items-center gap-2 text-sm text-zinc-300">
              <KeyRound className="h-4 w-4 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />
              Serial key
            </label>
            <input
              id="install-serial-key"
              value={serialKey}
              onChange={(event) => setSerialKey(formatSerialKeyInput(event.target.value))}
              placeholder="BYODJ-XXXX-XXXX-XXXX-XXXX"
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 font-mono text-sm tracking-wider text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none"
            />
            {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
            <button type="submit" className={`${BUTTON_PRIMARY} w-full`} disabled={busy}>
              {busy ? 'Activating…' : 'Activate & Install'}
            </button>
          </form>
        </section>
      </div>
    </div>
  )
}
