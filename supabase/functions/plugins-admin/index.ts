// Admin plugin registry: upload .byom-plugin bundles and enable or disable them.
// Deploy with: supabase functions deploy plugins-admin
// Requires migration 20261220000000_plugin_registry.sql. SUPABASE_SERVICE_ROLE_KEY is provided automatically.
//
// Routes (the function is mounted at /functions/v1/plugins-admin):
//   POST   (any path)               JSON body { action: "upsert", manifest, bundle_url, sha256_hash }.
//                                   The browser uploads the .byom-plugin binary to the plugin-bundles bucket first.
//                                   Same slug with a different version updates the plugin in place.
//   PATCH  /plugins/:id/toggle      JSON body { "enabled": boolean }
//   DELETE /plugins/:id             removes the record and its bundle
// Listing is handled by RLS on public.plugins: admins read every row, other users read enabled rows only.
// Signed download URLs for enabled plugins are issued by the plugins-sync function.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { type PluginManifest, validatePluginManifest } from '../_shared/pluginManifest.ts'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
}

// Applies CORS headers to every response, including ones built elsewhere and unexpected failures.
// Preflight echoes the requested headers so no custom or multipart header is blocked.
function withCors(response: Response, request: Request) {
  const headers = new Headers(response.headers)
  const requested = request.headers.get('access-control-request-headers')
  for (const [key, value] of Object.entries(CORS_HEADERS)) headers.set(key, value)
  if (requested) headers.set('Access-Control-Allow-Headers', requested)
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}

const BUCKET = 'plugin-bundles'
const MAX_BUNDLE_BYTES = 50 * 1024 * 1024
const SHA256_PATTERN = /^[0-9a-f]{64}$/
const PROFILE_PAGE_SIZE = 1000
const NOTIFICATION_BATCH_SIZE = 500
const REALTIME_CHANNEL = 'plugins'
const OFFICIAL_SENDER = 'B.Y.O.M'

const TOGGLE_PATH = /\/plugins\/([0-9a-fA-F-]{36})\/toggle\/?$/
const PLUGIN_PATH = /\/plugins\/([0-9a-fA-F-]{36})\/?$/

type PluginRow = {
  id: string
  slug: string
  name: string
  version: string
  bundle_url: string | null
  sha256_hash: string | null
  is_enabled: boolean
}

// supabase-js errors are plain objects with a message, not Error instances, so read the message explicitly.
function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message
  if (typeof error === 'object' && error !== null && 'message' in error) return String((error as { message: unknown }).message)
  return ''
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
  if (authError || !userData.user) return { ok: false, response: errorResponse(`Invalid or expired session: ${authError?.message || 'missing user'}`, 401) }

  const { data: isAdmin, error: adminError } = await userClient.rpc('is_admin')
  if (adminError) return { ok: false, response: errorResponse('Could not verify admin access', 500) }
  if (!isAdmin) return { ok: false, response: errorResponse('Admin access required', 403) }

  return { ok: true, userId: userData.user.id }
}

async function sha256Hex(bytes: Uint8Array<ArrayBuffer>) {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

// Downloads the uploaded object and checks its bytes against the hash the client reported.
// The stored bytes are what the database record describes, whatever the browser sent.
async function verifyStoredBundle(client: SupabaseClient, objectPath: string, expectedSha256: string) {
  const { data, error } = await client.storage.from(BUCKET).download(objectPath)
  if (error || !data) {
    return { ok: false as const, status: 422, message: 'The bundle was not found in storage. Upload it before saving the plugin.' }
  }
  if (data.size > MAX_BUNDLE_BYTES) {
    await client.storage.from(BUCKET).remove([objectPath])
    return { ok: false as const, status: 413, message: 'Plugin bundles must be 50 MB or smaller.' }
  }
  const actual = await sha256Hex(new Uint8Array(await data.arrayBuffer()))
  if (actual !== expectedSha256) {
    await client.storage.from(BUCKET).remove([objectPath])
    return { ok: false as const, status: 422, message: 'The uploaded bundle does not match sha256_hash.' }
  }
  return { ok: true as const }
}

async function handleUpsert(request: Request, adminId: string) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return errorResponse('Request body must be JSON.', 400)
  }
  const input = (body ?? {}) as { action?: unknown; manifest?: unknown; bundle_url?: unknown; sha256_hash?: unknown }
  if (input.action !== 'upsert') return errorResponse('Unknown action. Expected "upsert".', 400)

  const validation = validatePluginManifest(input.manifest)
  if (!validation.ok) return errorResponse('manifest is invalid.', 422, validation.errors)
  const manifest = validation.manifest

  const sha256 = typeof input.sha256_hash === 'string' ? input.sha256_hash : ''
  if (!SHA256_PATTERN.test(sha256)) {
    return errorResponse('sha256_hash must be a lowercase hex SHA-256 digest.', 400)
  }
  const objectPath = `${manifest.id}/${manifest.version}/${sha256}.byom-plugin`
  if (input.bundle_url !== objectPath) {
    return errorResponse('bundle_url must be the storage path for this manifest and sha256_hash.', 400)
  }

  const serviceClient = serviceClientFor()
  const { data: existing, error: lookupError } = await serviceClient
    .from('plugins')
    .select('id, version, bundle_url, is_enabled')
    .eq('slug', manifest.id)
    .maybeSingle()
  if (lookupError) return errorResponse('Could not check existing plugins', 500)
  if (existing && existing.version === manifest.version) {
    if (existing.bundle_url !== objectPath) await serviceClient.storage.from(BUCKET).remove([objectPath])
    return errorResponse(`Version ${manifest.version} of "${manifest.id}" already exists. Bump the version to upload it again.`, 409)
  }

  const stored = await verifyStoredBundle(serviceClient, objectPath, sha256)
  if (!stored.ok) return errorResponse(stored.message, stored.status)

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

  if (existing && existing.bundle_url && existing.bundle_url !== objectPath) {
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
  // Coming Soon cards have no bundle, so there is nothing to install yet.
  if (enabled && !current.bundle_url) {
    return errorResponse('Upload a .byom-plugin bundle before enabling this plugin.', 400)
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
      const reason = errorMessage(error)
      console.error('plugin notification failed', { pluginId, reason })
      warnings.push(`The plugin is enabled, but notifications could not be delivered${reason ? `: ${reason}` : '.'}`)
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
  // 23503 is a foreign key violation: serial keys still reference this plugin.
  if (deleteError?.code === '23503') {
    return errorResponse('This plugin has serial keys or orders. Revoke them or disable the plugin instead of deleting it.', 409)
  }
  if (deleteError) return errorResponse('Could not delete the plugin', 500)

  const warnings: string[] = []
  if (current.bundle_url) {
    const { error: storageError } = await serviceClient.storage.from(BUCKET).remove([current.bundle_url])
    if (storageError) {
      console.error('plugin bundle removal failed', { pluginId, error: storageError.message })
      warnings.push('The plugin was deleted, but its bundle could not be removed from storage.')
    }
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
  const isUpsert = request.method === 'POST'
  const toggleMatch = request.method === 'PATCH' ? pathname.match(TOGGLE_PATH) : null
  const deleteMatch = request.method === 'DELETE' ? pathname.match(PLUGIN_PATH) : null
  if (!isUpsert && !toggleMatch && !deleteMatch) return errorResponse('Not found', 404)

  const admin = await requireAdmin(request)
  if (!admin.ok) return admin.response

  if (isUpsert) return handleUpsert(request, admin.userId)
  if (deleteMatch) return handleDelete(deleteMatch[1], admin.userId)
  return handleToggle(request, toggleMatch![1], admin.userId)
}

Deno.serve(async (request) => {
  try {
    return withCors(await route(request), request)
  } catch (error) {
    console.error('plugins-admin unhandled error', error)
    return withCors(errorResponse('Unexpected server error', 500), request)
  }
})
