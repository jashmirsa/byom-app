import { fetchEnabledPluginsForSync } from './plugins'

export function isDesktopPluginHost() {
  return typeof window !== 'undefined' && Boolean(window.byomPlugins)
}

// Fetches enabled plugins with fresh signed URLs and hands them to the Electron main process to install.
export async function syncDesktopPlugins() {
  if (!isDesktopPluginHost()) return []
  const plugins = await fetchEnabledPluginsForSync()
  return window.byomPlugins.sync(plugins)
}

export async function listDesktopPlugins() {
  if (!isDesktopPluginHost()) return []
  return window.byomPlugins.list()
}
