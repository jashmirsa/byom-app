import { useParams } from 'react-router-dom'
import PageHeader from '../../components/PageHeader'
import { useDesktopPlugins } from '../../context/DesktopPluginContext'

// The plugin runs in an opaque-origin iframe (no allow-same-origin), so it cannot reach the app's session or the Electron bridge.
export default function PluginHost() {
  const { pluginId } = useParams()
  const { installed, syncing, isDesktop } = useDesktopPlugins()
  const plugin = installed.find((item) => item.slug === pluginId)

  if (!isDesktop) {
    return <PageHeader eyebrow="Plugins" title="Desktop only" description="This plugin runs in the BYOM desktop app." />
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

  return (
    <div className="flex h-full min-h-[70vh] flex-col">
      <PageHeader eyebrow="Plugin" title={plugin.name} description={`Version ${plugin.version}`} />
      <iframe
        title={plugin.name}
        src={plugin.entryUrl}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        className="min-h-[60vh] w-full flex-1 rounded-xl border border-white/10 bg-[#09090b]"
      />
    </div>
  )
}
