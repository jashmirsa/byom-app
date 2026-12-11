import { unzipSync } from 'fflate'
import { supabase } from './supabase'
import { validatePluginManifest } from '../../supabase/functions/_shared/pluginManifest'

export const PLUGIN_BUNDLE_EXTENSIONS = ['.byom-plugin', '.zip']

const PLUGIN_BUCKET = 'plugin-bundles'
const MAX_BUNDLE_BYTES = 50 * 1024 * 1024
const MAX_MANIFEST_BYTES = 64 * 1024

const PLUGIN_COLUMNS = 'id, slug, name, version, sha256_hash, manifest_json, is_enabled, created_at, updated_at'

// supabase-js hides the function's JSON error behind error.context; surface the message the function returned.
async function invokeError(error) {
  const body = await error?.context?.json?.().catch(() => null)
  return new Error(body?.error || error?.message || 'Plugin request failed.')
}

async function sha256Hex(buffer) {
  const digest = await crypto.subtle.digest('SHA-256', buffer)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

// Reads the archive in the browser: validates manifest.json and checks that its entry files exist.
async function readPluginBundle(file) {
  if (file.size === 0) throw new Error('The selected file is empty.')
  if (file.size > MAX_BUNDLE_BYTES) throw new Error('Plugin bundles must be 50 MB or smaller.')

  const bytes = new Uint8Array(await file.arrayBuffer())
  const names = new Set()
  let manifestBytes
  try {
    const files = unzipSync(bytes, {
      filter(info) {
        names.add(info.name)
        if (info.name !== 'manifest.json') return false
        if (info.originalSize > MAX_MANIFEST_BYTES) throw new Error('manifest.json is too large.')
        return true
      },
    })
    manifestBytes = files['manifest.json']
  } catch (error) {
    throw new Error(`Invalid plugin archive: ${error.message || 'the archive could not be read.'}`)
  }
  if (!manifestBytes) throw new Error('The archive must contain manifest.json at its root.')

  let parsed
  try {
    parsed = JSON.parse(new TextDecoder().decode(manifestBytes))
  } catch {
    throw new Error('manifest.json is not valid JSON.')
  }
  const validation = validatePluginManifest(parsed)
  if (!validation.ok) throw new Error(`manifest.json is invalid: ${validation.errors.join(' ')}`)
  const manifest = validation.manifest

  const missing = [manifest.entry.renderer, manifest.entry.worker].filter((path) => path && !names.has(path))
  if (missing.length) throw new Error(`The archive is missing files referenced by manifest.json: ${missing.join(', ')}`)

  return { manifest, sha256: await sha256Hex(bytes) }
}

export async function fetchPlugins() {
  const { data, error } = await supabase.from('plugins').select(PLUGIN_COLUMNS).order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

// Uploads the binary straight to the private bucket, then asks plugins-admin to save the record with a JSON body.
export async function uploadPluginBundle(file) {
  const { manifest, sha256 } = await readPluginBundle(file)
  const bundlePath = `${manifest.id}/${manifest.version}/${sha256}.byom-plugin`

  const { error: storageError } = await supabase.storage.from(PLUGIN_BUCKET).upload(bundlePath, file, {
    contentType: 'application/octet-stream',
    upsert: true,
  })
  if (storageError) throw new Error(`Could not upload the bundle: ${storageError.message}`)

  const { data, error } = await supabase.functions.invoke('plugins-admin', {
    body: { action: 'upsert', manifest, bundle_url: bundlePath, sha256_hash: sha256 },
  })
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
