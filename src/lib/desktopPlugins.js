import { fetchEnabledPluginsForSync } from './plugins'

export function isDesktopPluginHost() {
  return typeof window !== 'undefined' && Boolean(window.byomPlugins)
}

// Fetches enabled plugins with fresh signed URLs and hands them to the Electron main process to install.
// Resolves to the installed plugin list; the main process returns { ok, error, installed, errors }.
export async function syncDesktopPlugins() {
  if (!isDesktopPluginHost()) return []
  const plugins = await fetchEnabledPluginsForSync()
  const result = await window.byomPlugins.sync(plugins)
  if (!result?.ok) throw new Error(result?.error || 'Desktop plugin sync failed.')
  if (result.errors?.length) console.error('Desktop plugin install errors', result.errors)
  return Array.isArray(result.installed) ? result.installed : []
}

export async function listDesktopPlugins() {
  if (!isDesktopPluginHost()) return []
  return window.byomPlugins.list()
}

// Installs a .byom-plugin the user activated. entry carries slug, version and the license sha256_hash.
export async function installDesktopPlugin({ entry, bytes }) {
  if (!isDesktopPluginHost()) throw new Error('Plugins can only be installed in the BYOM desktop app.')
  const result = await window.byomPlugins.install({ entry, bytes })
  if (!result?.ok) throw new Error(result?.error || 'Plugin install failed.')
  return Array.isArray(result.installed) ? result.installed : []
}
