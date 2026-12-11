// Admin plugin registry: upload .byom-plugin bundles and enable or disable them.
// Deploy with: supabase functions deploy plugins-admin
// Requires migration 20261220000000_plugin_registry.sql. SUPABASE_SERVICE_ROLE_KEY is provided automatically.
//
// Routes (the function is mounted at /functions/v1/plugins-admin):
//   POST   /plugins/upload          multipart form, field "file" = .byom-plugin / .zip archive.
//                                   Same slug with a different version updates the plugin in place.
//   PATCH  /plugins/:id/toggle      JSON body { "enabled": boolean }
//   DELETE /plugins/:id             removes the record and its bundle
// Listing is handled by RLS on public.plugins: admins read every row, other users read enabled rows only.
// Signed download URLs for enabled plugins are issued by the plugins-sync function.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { unzipSync } from 'npm:fflate@0.8.2'
import { type PluginManifest, validatePluginManifest } from '../_shared/pluginManifest.ts'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
}

// Applies CORS headers to every response, including ones built elsewhere and unexpected failures.
function withCors(response: Response) {
  const headers = new Headers(response.headers)
  for (const [key, value] of Object.entries(CORS_HEADERS)) headers.set(key, value)
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}

const BUCKET = 'plugin-bundles'
const MAX_BUNDLE_BYTES = 50 * 1024 * 1024
const MAX_MANIFEST_BYTES = 64 * 1024
const PROFILE_PAGE_SIZE = 1000
const NOTIFICATION_BATCH_SIZE = 500
const REALTIME_CHANNEL = 'plugins'
const OFFICIAL_SENDER = 'B.Y.O.M'

const UPLOAD_PATH = /\/plugins\/upload\/?$/
const TOGGLE_PATH = /\/plugins\/([0-9a-fA-F-]{36})\/toggle\/?$/
const PLUGIN_PATH = /\/plugins\/([0-9a-fA-F-]{36})\/?$/

type PluginRow = {
  id: string
  slug: string
  name: string
  version: string
  bundle_url: string
  sha256_hash: string
  manifest_json: PluginManifest
  is_enabled: boolean
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
}

function errorResponse(message: string, status: number, details?: string[]) {
  return json({ ok: false, error: message, ...(details ? { details } : {}) }, status)
}

function serviceClientFor() {
  return createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

// Verifies the caller's JWT, then asks the database whether that user is an admin (public.is_admin()).
async function requireAdmin(request: Request): Promise<{ ok: true; userId: string } | { ok: false; response: Response }> {
  const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return { ok: false, response: errorResponse('Missing authorization token', 401) }

  const userClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: userData, error: authError } = await userClient.auth.getUser(token)
  if (authError || !userData.user) return { ok: false, response: errorResponse('Invalid or expired session', 401) }

  const { data: isAdmin, error: adminError } = await userClient.rpc('is_admin')
  if (adminError) return { ok: false, response: errorResponse('Could not verify admin access', 500) }
  if (!isAdmin) return { ok: false, response: errorResponse('Admin access required', 403) }

  return { ok: true, userId: userData.user.id }
}

async function sha256Hex(bytes: Uint8Array) {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

// Reads manifest.json from the archive root and reports every entry name, so renderer and worker paths can be checked.
function readArchive(bytes: Uint8Array) {
  const names = new Set<string>()
  let manifestText: string | null = null
  const files = unzipSync(bytes, {
    filter(info) {
      names.add(info.name)
      if (info.name !== 'manifest.json') return false
      if ((info.originalSize ?? 0) > MAX_MANIFEST_BYTES) throw new Error('manifest.json is too large.')
      return true
    },
  })
  const manifestBytes = files['manifest.json']
  if (manifestBytes) manifestText = new TextDecoder().decode(manifestBytes)
  return { names, manifestText }
}

async function handleUpload(request: Request, adminId: string) {
  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return errorResponse('Upload must be sent as multipart form data with a "file" field.', 400)
  }
  const file = form.get('file')
  if (!(file instanceof File)) return errorResponse('Attach a .byom-plugin or .zip archive in the "file" field.', 400)
  if (file.size === 0) return errorResponse('The uploaded archive is empty.', 400)
  if (file.size > MAX_BUNDLE_BYTES) return errorResponse('Plugin bundles must be 50 MB or smaller.', 413)

  const bytes = new Uint8Array(await file.arrayBuffer())

  let archive: { names: Set<string>; manifestText: string | null }
  try {
    archive = readArchive(bytes)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The archive could not be read.'
    return errorResponse(`Invalid plugin archive: ${message}`, 400)
  }
  if (archive.manifestText === null) return errorResponse('The archive must contain manifest.json at its root.', 400)

  let parsed: unknown
  try {
    parsed = JSON.parse(archive.manifestText)
  } catch {
    return errorResponse('manifest.json is not valid JSON.', 400)
  }
  const validation = validatePluginManifest(parsed)
  if (!validation.ok) return errorResponse('manifest.json is invalid.', 422, validation.errors)
  const manifest = validation.manifest

  const missingEntries = [manifest.entry.renderer, manifest.entry.worker]
    .filter((path): path is string => Boolean(path) && !archive.names.has(path as string))
  if (missingEntries.length) {
    return errorResponse('The archive is missing files referenced by manifest.json.', 422, missingEntries)
  }

  const serviceClient = serviceClientFor()
  const { data: existing, error: lookupError } = await serviceClient
    .from('plugins')
    .select('id, version, bundle_url, is_enabled')
    .eq('slug', manifest.id)
    .maybeSingle()
  if (lookupError) return errorResponse('Could not check existing plugins', 500)
  if (existing && existing.version === manifest.version) {
    return errorResponse(`Version ${manifest.version} of "${manifest.id}" already exists. Bump the version to upload it again.`, 409)
  }

  const sha256 = await sha256Hex(bytes)
  const objectPath = `${manifest.id}/${manifest.version}/${sha256}.byom-plugin`

  const { error: uploadError } = await serviceClient.storage
    .from(BUCKET)
    .upload(objectPath, bytes, { contentType: 'application/zip', upsert: true })
  if (uploadError) return errorResponse(`Could not store the bundle: ${uploadError.message}`, 500)

  const fields = {
    name: manifest.name,
    version: manifest.version,
    bundle_url: objectPath,
    sha256_hash: sha256,
    manifest_json: manifest,
  }
  const selectColumns = 'id, slug, name, version, bundle_url, sha256_hash, manifest_json, is_enabled'
  const { data: row, error: saveError } = existing
    ? await serviceClient.from('plugins').update(fields).eq('id', existing.id).select(selectColumns).single()
    : await serviceClient
      .from('plugins')
      .insert({ ...fields, slug: manifest.id, is_enabled: false })
      .select(selectColumns)
      .single()
  if (saveError || !row) {
    await serviceClient.storage.from(BUCKET).remove([objectPath])
    return errorResponse('Could not save the plugin record', 500)
  }

  if (existing && existing.bundle_url !== objectPath) {
    const { error: cleanupError } = await serviceClient.storage.from(BUCKET).remove([existing.bundle_url])
    if (cleanupError) console.error('previous plugin bundle cleanup failed', { pluginId: row.id, error: cleanupError.message })
  }

  // Clients that already run this plugin re-sync when it changes.
  let warnings: string[] = []
  if (existing?.is_enabled) {
    const warning = await broadcast(serviceClient, 'plugin:enabled', enabledEventPayload(row as PluginRow))
    if (warning) warnings = [warning]
  }

  console.info('plugin uploaded', { pluginId: row.id, slug: manifest.id, version: manifest.version, updated: Boolean(existing), adminId })
  return json({ ok: true, plugin: row, updated: Boolean(existing), warnings }, existing ? 200 : 201)
}


// Returns every approved profile id, paging past PostgREST's default row limit.
async function approvedProfileIds(client: SupabaseClient) {
  const ids: string[] = []
  for (let from = 0; ; from += PROFILE_PAGE_SIZE) {
    const { data, error } = await client
      .from('profiles')
      .select('id')
      .eq('status', 'approved')
      .order('id')
      .range(from, from + PROFILE_PAGE_SIZE - 1)
    if (error) throw error
    ids.push(...(data ?? []).map((row) => row.id as string))
    if ((data ?? []).length < PROFILE_PAGE_SIZE) break
  }
  return ids
}

// Persistent in-app notice for every approved user. The insert also fires the existing notifications realtime listener.
async function notifyUsersOfPlugin(client: SupabaseClient, plugin: PluginRow) {
  const { manifest_json: manifest } = plugin
  const userIds = await approvedProfileIds(client)
  const rows = userIds.map((userId) => ({
    user_id: userId,
    category: 'system',
    title: manifest.announcement.title,
    body: manifest.announcement.body,
    payload: {
      sender: OFFICIAL_SENDER,
      category: 'Plugins',
      audience: 'all',
      kind: 'plugin:enabled',
      plugin_id: plugin.id,
      plugin_slug: plugin.slug,
      route: manifest.sidebar.route,
    },
  }))
  for (let index = 0; index < rows.length; index += NOTIFICATION_BATCH_SIZE) {
    const { error } = await client.from('notifications').insert(rows.slice(index, index + NOTIFICATION_BATCH_SIZE))
    if (error) throw error
  }
  return rows.length
}

// Payload clients use to install or refresh an enabled plugin and add it to the sidebar.
function enabledEventPayload(plugin: PluginRow) {
  const { manifest_json: manifest } = plugin
  return {
    plugin_id: plugin.id,
    slug: plugin.slug,
    name: manifest.name,
    version: manifest.version,
    platform: manifest.platform,
    sidebar: manifest.sidebar,
  }
}

// Sends one realtime broadcast. Outside a subscribed socket, supabase-js delivers it over the REST API.
// Returns a warning instead of throwing: the database change has already been committed.
async function broadcast(client: SupabaseClient, event: 'plugin:enabled' | 'plugin:disabled', payload: Record<string, unknown>) {
  const channel = client.channel(REALTIME_CHANNEL)
  try {
    await channel.send({ type: 'broadcast', event, payload })
    return null
  } catch (error) {
    console.error(`${event} broadcast failed`, error)
    return `The plugin change was saved, but live clients were not notified (${event}).`
  } finally {
    await client.removeChannel(channel)
  }
}

async function handleToggle(request: Request, pluginId: string, adminId: string) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return errorResponse('Request body must be JSON', 400)
  }
  const enabled = (body as { enabled?: unknown } | null)?.enabled
  if (typeof enabled !== 'boolean') return errorResponse('Body must include "enabled": true or false.', 400)

  const serviceClient = serviceClientFor()
  const { data: current, error: loadError } = await serviceClient
    .from('plugins')
    .select('id, slug, name, version, bundle_url, sha256_hash, manifest_json, is_enabled')
    .eq('id', pluginId)
    .maybeSingle()
  if (loadError) return errorResponse('Could not load the plugin', 500)
  if (!current) return errorResponse('Plugin not found', 404)

  if (current.is_enabled === enabled) {
    return json({ ok: true, plugin: current, changed: false, notified: 0, warnings: [] })
  }

  const { data: updated, error: updateError } = await serviceClient
    .from('plugins')
    .update({ is_enabled: enabled })
    .eq('id', pluginId)
    .select('id, slug, name, version, bundle_url, sha256_hash, manifest_json, is_enabled')
    .single()
  if (updateError || !updated) return errorResponse('Could not update the plugin', 500)

  const plugin = updated as PluginRow
  const warnings: string[] = []
  let notified = 0

  if (enabled) {
    try {
      notified = await notifyUsersOfPlugin(serviceClient, plugin)
    } catch (error) {
      console.error('plugin notification failed', { pluginId, error })
      warnings.push('The plugin is enabled, but notifications could not be delivered.')
    }
    const warning = await broadcast(serviceClient, 'plugin:enabled', enabledEventPayload(plugin))
    if (warning) warnings.push(warning)
  } else {
    const warning = await broadcast(serviceClient, 'plugin:disabled', { plugin_id: plugin.id, slug: plugin.slug })
    if (warning) warnings.push(warning)
  }

  console.info('plugin toggled', { pluginId, enabled, adminId, notified })
  return json({ ok: true, plugin, changed: true, notified, warnings })
}

async function handleDelete(pluginId: string, adminId: string) {
  const serviceClient = serviceClientFor()
  const { data: current, error: loadError } = await serviceClient
    .from('plugins')
    .select('id, slug, bundle_url, is_enabled')
    .eq('id', pluginId)
    .maybeSingle()
  if (loadError) return errorResponse('Could not load the plugin', 500)
  if (!current) return errorResponse('Plugin not found', 404)

  const { error: deleteError } = await serviceClient.from('plugins').delete().eq('id', pluginId)
  if (deleteError) return errorResponse('Could not delete the plugin', 500)

  const warnings: string[] = []
  const { error: storageError } = await serviceClient.storage.from(BUCKET).remove([current.bundle_url])
  if (storageError) {
    console.error('plugin bundle removal failed', { pluginId, error: storageError.message })
    warnings.push('The plugin was deleted, but its bundle could not be removed from storage.')
  }
  if (current.is_enabled) {
    const warning = await broadcast(serviceClient, 'plugin:disabled', { plugin_id: current.id, slug: current.slug })
    if (warning) warnings.push(warning)
  }

  console.info('plugin deleted', { pluginId, adminId })
  return json({ ok: true, deletedId: pluginId, warnings })
}

async function route(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response('ok', { status: 200, headers: CORS_HEADERS })

  const { pathname } = new URL(request.url)
  const isUpload = request.method === 'POST' && UPLOAD_PATH.test(pathname)
  const toggleMatch = request.method === 'PATCH' ? pathname.match(TOGGLE_PATH) : null
  const deleteMatch = request.method === 'DELETE' ? pathname.match(PLUGIN_PATH) : null
  if (!isUpload && !toggleMatch && !deleteMatch) return errorResponse('Not found', 404)

  const admin = await requireAdmin(request)
  if (!admin.ok) return admin.response

  if (isUpload) return handleUpload(request, admin.userId)
  if (deleteMatch) return handleDelete(deleteMatch[1], admin.userId)
  return handleToggle(request, toggleMatch![1], admin.userId)
}

Deno.serve(async (request) => {
  try {
    return withCors(await route(request))
  } catch (error) {
    console.error('plugins-admin unhandled error', error)
    return withCors(errorResponse('Unexpected server error', 500))
  }
})
