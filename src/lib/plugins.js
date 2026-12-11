import { supabase } from './supabase'

export const PLUGIN_BUNDLE_EXTENSIONS = ['.byom-plugin', '.zip']

const PLUGIN_COLUMNS = 'id, slug, name, version, sha256_hash, manifest_json, is_enabled, created_at, updated_at'

// supabase-js hides the function's JSON error behind error.context; surface the message the function returned.
async function invokeError(error) {
  const body = await error?.context?.json?.().catch(() => null)
  return new Error(body?.error || error?.message || 'Plugin request failed.')
}

export async function fetchPlugins() {
  const { data, error } = await supabase.from('plugins').select(PLUGIN_COLUMNS).order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function uploadPluginBundle(file) {
  const form = new FormData()
  form.append('file', file)
  const { data, error } = await supabase.functions.invoke('plugins-admin/plugins/upload', { body: form })
  if (error) throw await invokeError(error)
  return data
}

export async function setPluginEnabled(pluginId, enabled) {
  const { data, error } = await supabase.functions.invoke(`plugins-admin/plugins/${pluginId}/toggle`, {
    method: 'PATCH',
    body: { enabled },
  })
  if (error) throw await invokeError(error)
  return data
}

export async function deletePlugin(pluginId) {
  const { data, error } = await supabase.functions.invoke(`plugins-admin/plugins/${pluginId}`, { method: 'DELETE' })
  if (error) throw await invokeError(error)
  return data
}

// Enabled plugins with fresh signed download URLs. Used by the desktop client to sync installs.
export async function fetchEnabledPluginsForSync() {
  const { data, error } = await supabase.functions.invoke('plugins-sync', { method: 'GET' })
  if (error) throw await invokeError(error)
  if (!data?.ok) throw new Error(data?.error || 'Could not load plugins.')
  return data.plugins ?? []
}

export function isPluginBundleFile(file) {
  const name = file?.name?.toLowerCase() ?? ''
  return PLUGIN_BUNDLE_EXTENSIONS.some((extension) => name.endsWith(extension))
}
