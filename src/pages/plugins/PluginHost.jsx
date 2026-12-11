import { useEffect, useRef } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import PageHeader from '../../components/PageHeader'
import { useBooking } from '../../context/BookingContext'
import { useDesktopPlugins } from '../../context/DesktopPluginContext'
import PluginLockScreen from './PluginLockScreen'

// Only these DJ Studio calls may be forwarded to the Electron bridge.
const DJ_STUDIO_SLUG = 'byo-dj'
const DJ_STUDIO_METHODS = new Set([
  'listUsbDrives',
  'pickAndScanFolder',
  'readTrack',
  'saveRender',
  'exportCopyTrack',
  'exportWriteLibrary',
  'loadLibrary',
  'saveLibrary',
])

// The plugin runs in an opaque-origin iframe (no allow-same-origin), so it cannot reach the app's session or the Electron bridge.
// Messages are accepted only from this iframe's contentWindow, and only an allowlisted set is forwarded to Electron.
export default function PluginHost() {
  const { pluginId } = useParams()
  const navigate = useNavigate()
  const { installed, syncing, isDesktop, ownedSlugs, licensesLoaded } = useDesktopPlugins()
  const { gigs } = useBooking()
  const plugin = installed.find((item) => item.slug === pluginId)
  const locked = pluginId === DJ_STUDIO_SLUG && licensesLoaded && !ownedSlugs.has(DJ_STUDIO_SLUG)
  const iframeRef = useRef(null)
  const gigsRef = useRef(gigs)

  useEffect(() => {
    gigsRef.current = gigs
  }, [gigs])

  useEffect(() => {
    if (!isDesktop || !plugin) return undefined
    const bridge = window.byomPlugins
    const isPluginWindow = (source) => Boolean(iframeRef.current) && source === iframeRef.current.contentWindow
    const reply = (message, transfer = []) => {
      iframeRef.current?.contentWindow?.postMessage(message, '*', transfer)
    }

    const onMessage = async (event) => {
      if (!isPluginWindow(event.source) || !event.data || typeof event.data !== 'object') return
      const { data } = event

      if (data.type === 'byom-plugin:request-gigs') {
        reply({
          type: 'byom:gigs',
          gigs: gigsRef.current.map((gig) => ({
            id: gig.id,
            name: gig.eventName,
            date: gig.date,
            venue: gig.venue,
          })),
        })
        return
      }

      if (plugin.slug !== DJ_STUDIO_SLUG || data.type !== 'byom-dj:invoke') return
      const { requestId, method, args } = data
      if (typeof requestId !== 'string' || !DJ_STUDIO_METHODS.has(method) || !bridge?.djStudio) {
        reply({ type: 'byom-dj:result', requestId, ok: false, error: 'Unsupported request.' })
        return
      }
      try {
        const result = await bridge.djStudio[method](args)
        const transfer = result instanceof ArrayBuffer ? [result] : []
        reply({ type: 'byom-dj:result', requestId, ok: true, result }, transfer)
      } catch (error) {
        reply({ type: 'byom-dj:result', requestId, ok: false, error: String(error?.message || 'Request failed.') })
      }
    }

    window.addEventListener('message', onMessage)
    const unsubscribeUsb = plugin.slug === DJ_STUDIO_SLUG && bridge?.djStudio
      ? bridge.djStudio.onUsbChanged((drives) => reply({ type: 'byom-dj:usb', drives }))
      : () => {}

    return () => {
      window.removeEventListener('message', onMessage)
      unsubscribeUsb()
    }
  }, [isDesktop, plugin])

  if (!isDesktop) {
    return <PageHeader eyebrow="Plugins" title="Desktop only" description="This plugin runs in the BYOM desktop app." />
  }

  if (locked) {
    return <PluginLockScreen pluginId={DJ_STUDIO_SLUG} pluginName="BYO DJ" />
  }

  if (!plugin) {
    return (
      <PageHeader
        eyebrow="Plugins"
        title={syncing ? 'Installing plugin' : 'Plugin not available'}
        description={syncing ? 'Downloading the latest version of this plugin.' : 'This plugin is not enabled or is not installed on this device.'}
      />
    )
  }

  const fullBleed = plugin.slug === DJ_STUDIO_SLUG || plugin.manifest?.fullBleed === true

  if (fullBleed) {
    return (
      <div className="flex min-h-0 w-full flex-1 flex-col md:h-[calc(100dvh-4.5rem)] h-[100dvh]">
        <div className="flex h-8 shrink-0 items-center gap-2 border-b border-white/10 bg-[#0B0E14] px-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex h-6 items-center gap-1.5 rounded-md border border-white/10 px-2 text-[11px] text-zinc-300 transition hover:bg-white/[0.06] hover:text-white"
          >
            <ArrowLeft size={12} />
            Back
          </button>
          <span className="text-[11px] tracking-wide text-zinc-500">{plugin.name}</span>
        </div>
        <iframe
          ref={iframeRef}
          title={plugin.name}
          src={plugin.entryUrl}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          className="block min-h-0 w-full flex-1 border-0 bg-[#0B0E14]"
        />
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-[70vh] flex-col">
      <PageHeader eyebrow="Plugin" title={plugin.name} description={`Version ${plugin.version}`} />
      <iframe
        ref={iframeRef}
        title={plugin.name}
        src={plugin.entryUrl}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        className="min-h-[60vh] w-full flex-1 rounded-xl border border-white/10 bg-[#09090b]"
      />
    </div>
  )
}
