// BYO DJ licensing: serial keys, free claims, paid orders, and signed downloads for licensed plugins.
// Deploy with: supabase functions deploy plugins-license
// Requires migration 20261223000000_plugin_marketplace_licensing.sql. SUPABASE_SERVICE_ROLE_KEY is provided automatically.
//
// POST /functions/v1/plugins-license with a JSON body { action, ... }:
//   generate_keys          (admin) { plugin_id, count? }      creates available serial keys
//   list_licenses          (admin) { plugin_id }              keys with owner and status
//   confirm_order          (admin) { license_id }             pending paid order -> active key
//   revoke_key             (admin) { license_id }
//   claim_or_purchase      (user)  { plugin_id | slug, buyer_email? }
//                                  free: active license + download; paid: pending order (admin confirms payment)
//   activate_key           (user)  { serial_key, plugin_id? } binds an available key to the caller
//   my_licenses            (user)  {}                         active and pending licenses; fresh download URLs
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

const BUCKET = 'plugin-bundles'
const SIGNED_URL_TTL_SECONDS = 300
const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // 32 symbols, so byte % 32 is unbiased
const SERIAL_KEY_PATTERN = /^[A-Z0-9]{2,8}(-[A-Z0-9]{4}){4}$/
const UUID_PATTERN = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,63}$/
const MAX_KEYS_PER_REQUEST = 100
const KEY_INSERT_ATTEMPTS = 5
const LICENSE_COLUMNS = 'id, plugin_id, serial_key, status, owner_user_id, buyer_email, activated_at, created_at'
const PLUGIN_COLUMNS = 'id, slug, name, version, bundle_url, sha256_hash, manifest_json, pricing_type, price_zar, price_usd, is_enabled, is_published_public'

type PluginRow = {
  id: string
  slug: string
  name: string
  version: string
  bundle_url: string
  sha256_hash: string
  manifest_json: Record<string, unknown>
  pricing_type: 'free' | 'paid'
  price_zar: number | null
  price_usd: number | null
  is_enabled: boolean
  is_published_public: boolean
}

type LicenseRow = {
  id: string
  plugin_id: string
  serial_key: string | null
  status: 'available' | 'pending' | 'active' | 'revoked'
  owner_user_id: string | null
  buyer_email: string
  activated_at: string | null
  created_at: string
}

type Caller = { userId: string; email: string; client: SupabaseClient }
type Input = Record<string, unknown>
type Handler = (input: Input, caller: Caller, service: SupabaseClient) => Promise<Response>

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

// Applies CORS headers to every response, including unexpected failures.
// Preflight echoes the requested headers so no custom header is blocked.
function withCors(response: Response, request: Request) {
  const headers = new Headers(response.headers)
  const requested = request.headers.get('access-control-request-headers')
  for (const [key, value] of Object.entries(CORS_HEADERS)) headers.set(key, value)
  if (requested) headers.set('Access-Control-Allow-Headers', requested)
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
}

function errorResponse(message: string, status: number) {
  return json({ ok: false, error: message }, status)
}

// supabase-js errors are plain objects, so read the message and code explicitly.
function errorMessage(error: unknown) {
  if (typeof error === 'object' && error !== null && 'message' in error) return String((error as { message: unknown }).message)
  return ''
}

function errorCode(error: unknown) {
  if (typeof error === 'object' && error !== null && 'code' in error) return String((error as { code: unknown }).code)
  return ''
}

function serviceClientFor() {
  return createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

// Verifies the caller's JWT and returns a client that runs as the caller.
async function authenticate(request: Request): Promise<{ ok: true; caller: Caller } | { ok: false; response: Response }> {
  const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return { ok: false, response: errorResponse('Missing authorization token', 401) }

  const client = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await client.auth.getUser(token)
  if (error || !data.user) return { ok: false, response: errorResponse('Invalid or expired session', 401) }
  return { ok: true, caller: { userId: data.user.id, email: data.user.email ?? '', client } }
}

// Uses public.is_admin() as the caller, the same check plugins-admin uses.
async function requireAdmin(caller: Caller) {
  const { data, error } = await caller.client.rpc('is_admin')
  if (error) return errorResponse('Could not verify admin access', 500)
  if (!data) return errorResponse('Admin access required', 403)
  return null
}

// Key prefix from the slug: byo-dj -> BYODJ.
function keyPrefix(slug: string) {
  const cleaned = slug.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 8)
  return cleaned.length >= 2 ? cleaned : 'BYOM'
}

function generateSerialKey(prefix: string) {
  const segment = () => {
    const bytes = crypto.getRandomValues(new Uint8Array(4))
    return Array.from(bytes, (byte) => KEY_ALPHABET[byte % KEY_ALPHABET.length]).join('')
  }
  return [prefix, segment(), segment(), segment(), segment()].join('-')
}

function isSerialKeyCollision(error: unknown) {
  return errorCode(error) === '23505' && errorMessage(error).includes('serial_key')
}

// Inserts licenses that each get a fresh serial key. A collision on serial_key retries the whole batch.
async function insertWithSerialKeys(client: SupabaseClient, prefix: string, rows: Record<string, unknown>[]) {
  let lastError: unknown = null
  for (let attempt = 0; attempt < KEY_INSERT_ATTEMPTS; attempt++) {
    const payload = rows.map((row) => ({ ...row, serial_key: generateSerialKey(prefix) }))
    const { data, error } = await client.from('plugin_licenses').insert(payload).select(LICENSE_COLUMNS)
    if (!error && data) return { ok: true as const, licenses: data as LicenseRow[] }
    if (!isSerialKeyCollision(error)) return { ok: false as const, error }
    lastError = error
  }
  return { ok: false as const, error: lastError }
}

async function loadPluginById(client: SupabaseClient, pluginId: string) {
  const { data, error } = await client.from('plugins').select(PLUGIN_COLUMNS).eq('id', pluginId).maybeSingle()
  if (error) throw error
  return (data as PluginRow | null) ?? null
}

async function loadPluginsByIds(client: SupabaseClient, ids: string[]) {
  if (ids.length === 0) return new Map<string, PluginRow>()
  const { data, error } = await client.from('plugins').select(PLUGIN_COLUMNS).in('id', ids)
  if (error) throw error
  return new Map((data as PluginRow[]).map((plugin) => [plugin.id, plugin]))
}

// Reads a plugin by id or slug from the request body.
async function loadPluginFromInput(client: SupabaseClient, input: Input) {
  if (typeof input.plugin_id === 'string' && UUID_PATTERN.test(input.plugin_id)) return loadPluginById(client, input.plugin_id)
  if (typeof input.slug === 'string' && SLUG_PATTERN.test(input.slug)) {
    const { data, error } = await client.from('plugins').select(PLUGIN_COLUMNS).eq('slug', input.slug).maybeSingle()
    if (error) throw error
    return (data as PluginRow | null) ?? null
  }
  return null
}

// Only the fields a buyer needs. Storage paths and the hash are added for downloads.
function publicPlugin(plugin: PluginRow) {
  return {
    id: plugin.id,
    slug: plugin.slug,
    name: plugin.name,
    version: plugin.version,
    pricing_type: plugin.pricing_type,
    price_zar: plugin.price_zar,
    price_usd: plugin.price_usd,
    manifest: plugin.manifest_json,
  }
}

function publicLicense(license: LicenseRow) {
  return {
    id: license.id,
    plugin_id: license.plugin_id,
    serial_key: license.serial_key,
    status: license.status,
    owner_user_id: license.owner_user_id,
    buyer_email: license.buyer_email,
    activated_at: license.activated_at,
    created_at: license.created_at,
  }
}

async function signedDownload(client: SupabaseClient, plugin: PluginRow) {
  const { data, error } = await client.storage.from(BUCKET).createSignedUrl(plugin.bundle_url, SIGNED_URL_TTL_SECONDS)
  if (error || !data) throw new Error(`Could not sign the download for ${plugin.slug}: ${error?.message ?? 'unknown error'}`)
  return { url: data.signedUrl, sha256_hash: plugin.sha256_hash, expires_in: SIGNED_URL_TTL_SECONDS }
}

// The caller's open license for a plugin (pending or active), if there is one.
async function openLicenseFor(client: SupabaseClient, pluginId: string, userId: string) {
  const { data, error } = await client
    .from('plugin_licenses')
    .select(LICENSE_COLUMNS)
    .eq('plugin_id', pluginId)
    .eq('owner_user_id', userId)
    .in('status', ['pending', 'active'])
    .maybeSingle()
  if (error) throw error
  return (data as LicenseRow | null) ?? null
}

// Response for a caller who already holds a license: a download when active, a pending notice otherwise.
async function licenseResponse(client: SupabaseClient, plugin: PluginRow, license: LicenseRow) {
  if (license.status === 'active') {
    return json({ ok: true, status: 'active', plugin: publicPlugin(plugin), license: publicLicense(license), download: await signedDownload(client, plugin) })
  }
  return json({
    ok: true,
    status: 'pending',
    plugin: publicPlugin(plugin),
    license: publicLicense(license),
    download: null,
    message: 'Your order is pending. Payment is confirmed by an admin, who then issues your serial key.',
  })
}

async function handleGenerateKeys(input: Input, _caller: Caller, service: SupabaseClient) {
  const count = input.count === undefined ? 1 : input.count
  if (typeof input.plugin_id !== 'string' || !UUID_PATTERN.test(input.plugin_id)) return errorResponse('plugin_id is required.', 400)
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > MAX_KEYS_PER_REQUEST) {
    return errorResponse(`count must be a whole number from 1 to ${MAX_KEYS_PER_REQUEST}.`, 400)
  }
  const plugin = await loadPluginById(service, input.plugin_id)
  if (!plugin) return errorResponse('Plugin not found', 404)

  const rows = Array.from({ length: count }, () => ({ plugin_id: plugin.id, status: 'available' }))
  const result = await insertWithSerialKeys(service, keyPrefix(plugin.slug), rows)
  if (!result.ok) {
    console.error('generate_keys failed', { pluginId: plugin.id, error: errorMessage(result.error) })
    return errorResponse('Could not generate serial keys.', 500)
  }
  return json({ ok: true, keys: result.licenses.map(publicLicense) }, 201)
}

async function handleListLicenses(input: Input, _caller: Caller, service: SupabaseClient) {
  if (typeof input.plugin_id !== 'string' || !UUID_PATTERN.test(input.plugin_id)) return errorResponse('plugin_id is required.', 400)
  const { data, error } = await service
    .from('plugin_licenses')
    .select(LICENSE_COLUMNS)
    .eq('plugin_id', input.plugin_id)
    .order('created_at', { ascending: false })
    .limit(1000)
  if (error) return errorResponse('Could not load serial keys.', 500)
  return json({ ok: true, licenses: (data as LicenseRow[]).map(publicLicense) })
}

async function handleConfirmOrder(input: Input, _caller: Caller, service: SupabaseClient) {
  if (typeof input.license_id !== 'string' || !UUID_PATTERN.test(input.license_id)) return errorResponse('license_id is required.', 400)
  const { data: pending, error: loadError } = await service
    .from('plugin_licenses')
    .select(LICENSE_COLUMNS)
    .eq('id', input.license_id)
    .maybeSingle()
  if (loadError) return errorResponse('Could not load the order.', 500)
  if (!pending) return errorResponse('Order not found', 404)
  if (pending.status !== 'pending') return errorResponse('Only pending orders can be confirmed.', 409)

  const plugin = await loadPluginById(service, (pending as LicenseRow).plugin_id)
  if (!plugin) return errorResponse('Plugin not found', 404)

  for (let attempt = 0; attempt < KEY_INSERT_ATTEMPTS; attempt++) {
    const { data, error } = await service
      .from('plugin_licenses')
      .update({ status: 'active', serial_key: generateSerialKey(keyPrefix(plugin.slug)), activated_at: new Date().toISOString() })
      .eq('id', input.license_id)
      .eq('status', 'pending')
      .select(LICENSE_COLUMNS)
      .maybeSingle()
    if (!error) {
      if (!data) return errorResponse('The order changed while confirming. Reload and try again.', 409)
      return json({ ok: true, license: publicLicense(data as LicenseRow) })
    }
    if (!isSerialKeyCollision(error)) return errorResponse('Could not confirm the order.', 500)
  }
  return errorResponse('Could not confirm the order.', 500)
}

async function handleRevokeKey(input: Input, _caller: Caller, service: SupabaseClient) {
  if (typeof input.license_id !== 'string' || !UUID_PATTERN.test(input.license_id)) return errorResponse('license_id is required.', 400)
  const { data, error } = await service
    .from('plugin_licenses')
    .update({ status: 'revoked' })
    .eq('id', input.license_id)
    .neq('status', 'revoked')
    .select(LICENSE_COLUMNS)
    .maybeSingle()
  if (error) return errorResponse('Could not revoke the key.', 500)
  if (!data) return errorResponse('Key not found or already revoked.', 404)
  return json({ ok: true, license: publicLicense(data as LicenseRow) })
}

async function handleClaimOrPurchase(input: Input, caller: Caller, service: SupabaseClient) {
  const plugin = await loadPluginFromInput(service, input)
  if (!plugin || !plugin.is_published_public || !plugin.is_enabled) return errorResponse('This plugin is not available.', 404)

  const existing = await openLicenseFor(service, plugin.id, caller.userId)
  if (existing) return licenseResponse(service, plugin, existing)

  if (plugin.pricing_type === 'free') {
    const result = await insertWithSerialKeys(service, keyPrefix(plugin.slug), [{
      plugin_id: plugin.id,
      status: 'active',
      owner_user_id: caller.userId,
      buyer_email: caller.email,
      activated_at: new Date().toISOString(),
    }])
    if (!result.ok) {
      // A concurrent claim for the same plugin already created the license.
      const raced = await openLicenseFor(service, plugin.id, caller.userId)
      if (raced) return licenseResponse(service, plugin, raced)
      console.error('free claim failed', { pluginId: plugin.id, error: errorMessage(result.error) })
      return errorResponse('Could not create your license.', 500)
    }
    return licenseResponse(service, plugin, result.licenses[0])
  }

  const buyerEmail = typeof input.buyer_email === 'string' && input.buyer_email.trim() ? input.buyer_email.trim() : caller.email
  if (!buyerEmail.includes('@')) return errorResponse('Enter a valid buyer email.', 400)

  const { data, error } = await service
    .from('plugin_licenses')
    .insert({ plugin_id: plugin.id, status: 'pending', owner_user_id: caller.userId, buyer_email: buyerEmail })
    .select(LICENSE_COLUMNS)
    .single()
  if (error || !data) {
    const raced = await openLicenseFor(service, plugin.id, caller.userId)
    if (raced) return licenseResponse(service, plugin, raced)
    console.error('paid order failed', { pluginId: plugin.id, error: errorMessage(error) })
    return errorResponse('Could not create your order.', 500)
  }
  return licenseResponse(service, plugin, data as LicenseRow)
}

async function handleActivateKey(input: Input, caller: Caller, service: SupabaseClient) {
  const serialKey = typeof input.serial_key === 'string' ? input.serial_key.trim().toUpperCase() : ''
  if (!SERIAL_KEY_PATTERN.test(serialKey)) return errorResponse('Enter a valid serial key, for example BYODJ-XXXX-XXXX-XXXX-XXXX.', 400)

  const { data: found, error: findError } = await service
    .from('plugin_licenses')
    .select(LICENSE_COLUMNS)
    .eq('serial_key', serialKey)
    .maybeSingle()
  if (findError) return errorResponse('Could not check the serial key.', 500)
  if (!found) return errorResponse('That serial key was not found.', 404)

  const license = found as LicenseRow
  if (license.status === 'revoked') return errorResponse('This serial key has been revoked.', 403)
  if (typeof input.plugin_id === 'string' && input.plugin_id !== license.plugin_id) {
    return errorResponse('This serial key belongs to a different plugin.', 422)
  }

  const plugin = await loadPluginById(service, license.plugin_id)
  if (!plugin || !plugin.is_enabled) return errorResponse('This plugin is not available right now.', 409)

  if (license.owner_user_id && license.owner_user_id !== caller.userId) {
    return errorResponse('This serial key is already activated on another account.', 409)
  }
  if (license.status === 'active') return licenseResponse(service, plugin, license)

  // Conditional update: only an unbound 'available' key can be claimed, so concurrent requests cannot both win.
  const { data: activated, error: activateError } = await service
    .from('plugin_licenses')
    .update({ status: 'active', owner_user_id: caller.userId, activated_at: new Date().toISOString() })
    .eq('id', license.id)
    .eq('status', 'available')
    .is('owner_user_id', null)
    .select(LICENSE_COLUMNS)
    .maybeSingle()
  if (activateError) {
    if (errorCode(activateError) === '23505') return errorResponse('You already hold a license for this plugin.', 409)
    return errorResponse('Could not activate the serial key.', 500)
  }
  if (!activated) return errorResponse('This serial key was just activated. Reload and try again.', 409)

  return licenseResponse(service, plugin, activated as LicenseRow)
}

async function handleMyLicenses(_input: Input, caller: Caller, service: SupabaseClient) {
  const { data, error } = await service
    .from('plugin_licenses')
    .select(LICENSE_COLUMNS)
    .eq('owner_user_id', caller.userId)
    .in('status', ['active', 'pending'])
    .order('created_at', { ascending: false })
  if (error) return errorResponse('Could not load your licenses.', 500)

  const licenses = data as LicenseRow[]
  const plugins = await loadPluginsByIds(service, [...new Set(licenses.map((license) => license.plugin_id))])
  const items = []
  for (const license of licenses) {
    const plugin = plugins.get(license.plugin_id)
    if (!plugin) continue
    const download = license.status === 'active' && plugin.is_enabled ? await signedDownload(service, plugin) : null
    items.push({ license: publicLicense(license), plugin: publicPlugin(plugin), download })
  }
  return json({ ok: true, licenses: items })
}

const ADMIN_ACTIONS: Record<string, Handler> = {
  generate_keys: handleGenerateKeys,
  list_licenses: handleListLicenses,
  confirm_order: handleConfirmOrder,
  revoke_key: handleRevokeKey,
}

const USER_ACTIONS: Record<string, Handler> = {
  claim_or_purchase: handleClaimOrPurchase,
  activate_key: handleActivateKey,
  my_licenses: handleMyLicenses,
}

async function route(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response('ok', { status: 200, headers: CORS_HEADERS })
  if (request.method !== 'POST') return errorResponse('Method not allowed', 405)

  const auth = await authenticate(request)
  if (!auth.ok) return auth.response

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return errorResponse('Request body must be JSON.', 400)
  }
  const input = (typeof body === 'object' && body !== null ? body : {}) as Input
  const action = typeof input.action === 'string' ? input.action : ''
  const service = serviceClientFor()

  const adminHandler = ADMIN_ACTIONS[action]
  if (adminHandler) {
    const denied = await requireAdmin(auth.caller)
    if (denied) return denied
    return adminHandler(input, auth.caller, service)
  }
  const userHandler = USER_ACTIONS[action]
  if (userHandler) return userHandler(input, auth.caller, service)
  return errorResponse('Unknown action.', 400)
}

Deno.serve(async (request) => {
  try {
    return withCors(await route(request), request)
  } catch (error) {
    console.error('plugins-license unhandled error', error)
    return withCors(errorResponse('Unexpected server error', 500), request)
  }
})
