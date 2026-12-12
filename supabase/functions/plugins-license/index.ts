// BYO DJ licensing: serial keys, free claims, paid orders, and signed downloads for licensed plugins.
// Deploy with: supabase functions deploy plugins-license
// Requires migration 20261223000000_plugin_marketplace_licensing.sql. SUPABASE_SERVICE_ROLE_KEY is provided automatically.
//
// POST /functions/v1/plugins-license with a JSON body { action, ... }:
//   generate_keys          (admin) { plugin_id, count? }      creates available serial keys
//   list_licenses          (admin) { plugin_id }              keys with owner and status
//   confirm_order          (admin) { license_id }             pending paid order -> active key
//   revoke_key             (admin) { license_id }
//   admin_grant_plugin     (admin) { target_user_id, plugin_id } unlocks a signed-up user without a serial key
//   admin_revoke_plugin    (admin) { target_user_id, plugin_id } revokes that user's open license
//   claim_or_purchase      (user)  { plugin_id | slug, buyer_email? }
//                                  free: active license + download; paid: pending order (admin confirms payment)
//   activate_key           (user)  { serial_key } binds an available key to the caller; the plugin is resolved from the key
//   my_licenses            (user)  {}                         owned keys; claims keys bought with the caller's confirmed email
//   submit_eft_request     (guest) { plugin_id, buyer_name, buyer_email, payment_reference, currency?, proof_path? }
//                                  no sign-in needed; the amount comes from the plugin listing
//   list_purchase_requests (admin) { status? }                EFT requests with signed proof-of-payment URLs
//   approve_eft_request    (admin) { request_id }             issues an available key, emails it via Resend, notifies the buyer
//   reject_eft_request     (admin) { request_id }
// Requires migrations 20261223000000_plugin_marketplace_licensing.sql and 20261224000000_plugin_eft_checkout.sql.
// Optional secrets: RESEND_API_KEY (required for approval emails), PLUGIN_FROM_EMAIL (defaults to BYOM Plugins <plugins@byom.co.za>),
// PUBLIC_APP_URL (defaults to https://byom.co.za).
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

const BUCKET = 'plugin-bundles'
const PROOF_BUCKET = 'plugin-payment-proofs'
const SIGNED_URL_TTL_SECONDS = 300
const PROOF_URL_TTL_SECONDS = 900
const RESEND_URL = 'https://api.resend.com/emails'
const DEFAULT_APP_URL = 'https://byom.co.za'
const OFFICIAL_SENDER = 'B.Y.O.M'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const REFERENCE_PATTERN = /^[A-Z0-9][A-Z0-9 _-]{2,39}$/
const PROOF_PATH_PATTERN = /^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,120}$/i
const AUTH_USERS_PAGE_SIZE = 1000
const AUTH_USERS_MAX_PAGES = 50
const PURCHASE_COLUMNS = 'id, plugin_id, buyer_name, buyer_email, payment_reference, amount, currency, proof_url, status, license_id, user_id, created_at, reviewed_at, plugins ( name, slug )'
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
  // Coming Soon cards have no bundle yet.
  bundle_url: string | null
  sha256_hash: string | null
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

type PurchaseRow = {
  id: string
  plugin_id: string
  buyer_name: string
  buyer_email: string
  payment_reference: string
  amount: number
  currency: 'ZAR' | 'USD'
  proof_url: string | null
  status: 'pending' | 'approved' | 'rejected'
  license_id: string | null
  user_id: string | null
  created_at: string
  reviewed_at: string | null
  plugins: { name: string; slug: string } | null
}

type Caller = { userId: string; email: string; emailConfirmed: boolean; client: SupabaseClient }
type Input = Record<string, unknown>
type Handler = (input: Input, caller: Caller, service: SupabaseClient) => Promise<Response>
// Guest actions run without a session. The caller is null when the request carries no valid session.
type GuestHandler = (input: Input, caller: Caller | null, service: SupabaseClient) => Promise<Response>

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
  const authHeader = request.headers.get('Authorization') || request.headers.get('authorization') || ''
  const token = authHeader.replace(/^Bearer\s+/i, '').trim()
  if (!token) return { ok: false, response: errorResponse('Missing Authorization Bearer token', 401) }

  const client = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  // The token is passed explicitly: getUser() with no argument reads a stored session, which a server client never has.
  const { data, error } = await client.auth.getUser(token)
  if (error || !data.user) return { ok: false, response: errorResponse(`Invalid or expired session: ${error?.message || 'missing user'}`, 401) }
  return {
    ok: true,
    caller: { userId: data.user.id, email: data.user.email ?? '', emailConfirmed: Boolean(data.user.email_confirmed_at), client },
  }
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
  if (!plugin.bundle_url || !plugin.sha256_hash) throw new Error(`${plugin.slug} has no bundle yet.`)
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
  if (!plugin || !plugin.bundle_url || !plugin.is_published_public || !plugin.is_enabled) return errorResponse('This plugin is not available.', 404)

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

// Accepts keys typed with any case, spacing or missing hyphens. Rebuilds the PREFIX-XXXX-XXXX-XXXX-XXXX form
// from the last 16 characters, since the prefix length varies by slug.
function canonicalSerialKey(raw: string) {
  const compact = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (compact.length < 18) return raw.trim().toUpperCase()
  const groups = compact.slice(-16).match(/.{4}/g) ?? []
  return [compact.slice(0, -16), ...groups].join('-')
}

// Serial keys are looked up with the service client so RLS never hides an unclaimed key.
// The plugin is resolved from the matched key, so the caller does not need to pass plugin_id.
async function handleActivateKey(input: Input, caller: Caller, service: SupabaseClient) {
  const serialKey = canonicalSerialKey(typeof input.serial_key === 'string' ? input.serial_key : '')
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
  if (license.owner_user_id && license.owner_user_id !== caller.userId) {
    return errorResponse('This serial key is already activated on another account.', 409)
  }

  const plugin = await loadPluginById(service, license.plugin_id)
  if (!plugin || !plugin.is_enabled) return errorResponse('This plugin is not available right now.', 409)
  if (license.status === 'active') return licenseResponse(service, plugin, license)

  // Conditional update: only a key that is unbound or already bound to this caller can be claimed, so concurrent requests cannot both win.
  const { data: activated, error: activateError } = await service
    .from('plugin_licenses')
    .update({
      status: 'active',
      owner_user_id: caller.userId,
      buyer_email: caller.email,
      activated_at: new Date().toISOString(),
    })
    .eq('id', license.id)
    .neq('status', 'revoked')
    .or(`owner_user_id.is.null,owner_user_id.eq.${caller.userId}`)
    .select(LICENSE_COLUMNS)
    .maybeSingle()
  if (activateError) {
    if (errorCode(activateError) === '23505') return errorResponse('You already hold a license for this plugin.', 409)
    return errorResponse('Could not activate the serial key.', 500)
  }
  if (!activated) return errorResponse('This serial key was just activated. Reload and try again.', 409)

  return licenseResponse(service, plugin, activated as LicenseRow)
}

// Inserts one in-app notification. Failures are logged; the licensing change has already been committed.
async function insertNotification(service: SupabaseClient, row: Record<string, unknown>) {
  const { error } = await service.from('notifications').insert(row)
  if (error) console.error('notification insert failed', { error: errorMessage(error) })
}

// Plugin Hub deep link. The hub pre-fills the key and unlocks the plugin in one click.
function unlockPath(pluginId: string, serialKey: string) {
  return `/plugins/hub?unlock=${encodeURIComponent(pluginId)}&key=${encodeURIComponent(serialKey)}`
}

// Tells a user their serial key is ready. The key is shown in-app, so the notification is the same whether it came from approval or a claim.
async function notifyLicenseIssued(service: SupabaseClient, userId: string, plugin: PluginRow, license: LicenseRow) {
  await insertNotification(service, {
    user_id: userId,
    category: 'system',
    title: `Your ${plugin.name} serial key is ready`,
    body: `Serial key ${license.serial_key}. Unlock ${plugin.name} in Plugin Hub and it installs automatically in the desktop app.`,
    payload: {
      sender: OFFICIAL_SENDER,
      category: 'Plugins',
      audience: 'user',
      kind: 'plugin:license_issued',
      plugin_id: plugin.id,
      plugin_slug: plugin.slug,
      license_id: license.id,
      serial_key: license.serial_key,
      route: unlockPath(plugin.id, license.serial_key),
    },
  })
}

// Keys bought with this email are attached to the account once the email is confirmed, so a guest's keys show up after sign-up.
async function claimLicensesByEmail(service: SupabaseClient, caller: Caller) {
  if (!caller.emailConfirmed || !caller.email) return [] as LicenseRow[]
  const email = caller.email.trim().toLowerCase()
  const { data, error } = await service
    .from('plugin_licenses')
    .select(LICENSE_COLUMNS)
    .eq('buyer_email', email)
    .eq('status', 'available')
    .is('owner_user_id', null)
  if (error) throw error

  const claimed: LicenseRow[] = []
  for (const license of data as LicenseRow[]) {
    // Conditional update: a key claimed by a concurrent request is skipped.
    const { data: row, error: updateError } = await service
      .from('plugin_licenses')
      .update({ owner_user_id: caller.userId })
      .eq('id', license.id)
      .eq('status', 'available')
      .is('owner_user_id', null)
      .select(LICENSE_COLUMNS)
      .maybeSingle()
    if (updateError) console.error('license claim failed', { licenseId: license.id, error: errorMessage(updateError) })
    else if (row) claimed.push(row as LicenseRow)
  }
  return claimed
}

async function handleMyLicenses(_input: Input, caller: Caller, service: SupabaseClient) {
  let claimed: LicenseRow[] = []
  try {
    claimed = await claimLicensesByEmail(service, caller)
  } catch (error) {
    console.error('email license claim failed', { error: errorMessage(error) })
  }

  const { data, error } = await service
    .from('plugin_licenses')
    .select(LICENSE_COLUMNS)
    .eq('owner_user_id', caller.userId)
    .in('status', ['available', 'active', 'pending'])
    .order('created_at', { ascending: false })
  if (error) return errorResponse('Could not load your licenses.', 500)

  const licenses = data as LicenseRow[]
  const plugins = await loadPluginsByIds(service, [...new Set(licenses.map((license) => license.plugin_id))])
  const claimedIds = new Set(claimed.map((license) => license.id))
  const items = []
  for (const license of licenses) {
    const plugin = plugins.get(license.plugin_id)
    if (!plugin) continue
    if (claimedIds.has(license.id)) await notifyLicenseIssued(service, caller.userId, plugin, license)
    const download = license.status === 'active' && plugin.is_enabled && plugin.bundle_url ? await signedDownload(service, plugin) : null
    items.push({ license: publicLicense(license), plugin: publicPlugin(plugin), download })
  }
  return json({ ok: true, licenses: items })
}

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function publicPurchase(row: PurchaseRow) {
  return {
    id: row.id,
    plugin_id: row.plugin_id,
    plugin: row.plugins,
    buyer_name: row.buyer_name,
    buyer_email: row.buyer_email,
    payment_reference: row.payment_reference,
    amount: row.amount,
    currency: row.currency,
    status: row.status,
    license_id: row.license_id,
    user_id: row.user_id,
    created_at: row.created_at,
    reviewed_at: row.reviewed_at,
  }
}

// Guest checkout. No session is required; a valid session, when sent, links the request to the account.
async function handleSubmitEftRequest(input: Input, caller: Caller | null, service: SupabaseClient) {
  if (typeof input.plugin_id !== 'string' || !UUID_PATTERN.test(input.plugin_id)) return errorResponse('plugin_id is required.', 400)
  const plugin = await loadPluginById(service, input.plugin_id)
  if (!plugin || !plugin.bundle_url || !plugin.is_published_public || !plugin.is_enabled) return errorResponse('This plugin is not available.', 404)
  if (plugin.pricing_type !== 'paid') return errorResponse('This plugin is free. Download it from the store instead.', 422)

  const buyerName = typeof input.buyer_name === 'string' ? input.buyer_name.trim() : ''
  if (!buyerName || buyerName.length > 120) return errorResponse('Enter your full name (120 characters or fewer).', 400)

  const emailInput = typeof input.buyer_email === 'string' && input.buyer_email.trim() ? input.buyer_email : caller?.email ?? ''
  const buyerEmail = emailInput.trim().toLowerCase()
  if (!EMAIL_PATTERN.test(buyerEmail)) return errorResponse('Enter a valid email address.', 400)

  const reference = typeof input.payment_reference === 'string' ? input.payment_reference.trim().toUpperCase() : ''
  if (!REFERENCE_PATTERN.test(reference)) {
    return errorResponse('Enter a payment reference of 3 to 40 letters, numbers, spaces, dashes or underscores.', 400)
  }

  const proofPath = typeof input.proof_path === 'string' && input.proof_path ? input.proof_path : null
  if (proofPath && !PROOF_PATH_PATTERN.test(proofPath)) return errorResponse('The proof of payment upload is invalid.', 400)

  // The amount comes from the listing, never from the request body.
  const currency: 'ZAR' | 'USD' = input.currency === 'USD' ? 'USD' : 'ZAR'
  const listed = currency === 'USD' ? plugin.price_usd : plugin.price_zar
  if (listed === null || listed === undefined) return errorResponse(`This plugin has no ${currency} price.`, 422)

  const { data: request, error } = await service
    .from('plugin_purchase_requests')
    .insert({
      plugin_id: plugin.id,
      buyer_name: buyerName,
      buyer_email: buyerEmail,
      payment_reference: reference,
      amount: Number(listed),
      currency,
      proof_url: proofPath,
      user_id: caller?.userId ?? null,
    })
    .select('id, payment_reference, amount, currency, status, created_at')
    .single()
  if (error || !request) {
    console.error('eft request insert failed', { pluginId: plugin.id, error: errorMessage(error) })
    return errorResponse('Could not save your payment request.', 500)
  }

  const { data: admins, error: adminError } = await service.from('profiles').select('id').ilike('role', 'admin')
  if (adminError) console.error('admin lookup failed', { error: errorMessage(adminError) })
  for (const admin of (admins ?? []) as { id: string }[]) {
    await insertNotification(service, {
      user_id: admin.id,
      category: 'system',
      title: `New plugin purchase request for ${plugin.name} from ${buyerName}`,
      body: `${currency} ${Number(listed).toFixed(2)} with reference ${reference}. Review it in Admin Studio > Plugins.`,
      payload: {
        sender: OFFICIAL_SENDER,
        category: 'Plugins',
        audience: 'admin',
        kind: 'plugin:purchase_request',
        plugin_id: plugin.id,
        purchase_request_id: request.id,
      },
    })
  }

  return json({
    ok: true,
    request: {
      id: request.id,
      plugin: { id: plugin.id, name: plugin.name, slug: plugin.slug },
      payment_reference: request.payment_reference,
      amount: request.amount,
      currency: request.currency,
      status: request.status,
      created_at: request.created_at,
    },
  }, 201)
}

async function signedProof(service: SupabaseClient, path: string) {
  const { data, error } = await service.storage.from(PROOF_BUCKET).createSignedUrl(path, PROOF_URL_TTL_SECONDS)
  if (error || !data) {
    console.error('proof signing failed', { error: errorMessage(error) })
    return null
  }
  return data.signedUrl
}

async function handleListPurchaseRequests(input: Input, _caller: Caller, service: SupabaseClient) {
  const status = typeof input.status === 'string' && ['pending', 'approved', 'rejected'].includes(input.status) ? input.status : null
  let query = service.from('plugin_purchase_requests').select(PURCHASE_COLUMNS).order('created_at', { ascending: false }).limit(200)
  if (status) query = query.eq('status', status)
  const { data, error } = await query
  if (error) return errorResponse('Could not load purchase requests.', 500)

  const rows = data as unknown as PurchaseRow[]
  const requests = []
  for (const row of rows) {
    requests.push({ ...publicPurchase(row), proof_signed_url: row.proof_url ? await signedProof(service, row.proof_url) : null })
  }
  const { count, error: countError } = await service
    .from('plugin_purchase_requests')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'pending')
  if (countError) return errorResponse('Could not count pending requests.', 500)
  return json({ ok: true, requests, pending_count: count ?? 0 })
}

// Finds an account by email. Returns it only when the address is confirmed, so nobody can claim keys with an unverified email.
async function confirmedUserForEmail(service: SupabaseClient, email: string) {
  const target = email.trim().toLowerCase()
  for (let page = 1; page <= AUTH_USERS_MAX_PAGES; page++) {
    const { data, error } = await service.auth.admin.listUsers({ page, perPage: AUTH_USERS_PAGE_SIZE })
    if (error) throw error
    const match = data.users.find((user) => (user.email ?? '').toLowerCase() === target)
    if (match) return match.email_confirmed_at ? match : null
    if (data.users.length < AUTH_USERS_PAGE_SIZE) break
  }
  return null
}

async function sendLicenseEmail(plugin: PluginRow, serialKey: string, buyerName: string, to: string) {
  const apiKey = Deno.env.get('RESEND_API_KEY')
  if (!apiKey) return { ok: false as const, error: 'RESEND_API_KEY is not configured' }

  const fromEmail = Deno.env.get('PLUGIN_FROM_EMAIL') || 'BYOM Plugins <plugins@byom.co.za>'
  const appUrl = (Deno.env.get('PUBLIC_APP_URL') || DEFAULT_APP_URL).replace(/\/+$/, '')
  const unlockUrl = `${appUrl}${unlockPath(plugin.id, serialKey)}`
  const name = escapeHtml(plugin.name)
  const key = escapeHtml(serialKey)
  const greeting = escapeHtml(buyerName)

  // The download link is not included: signed bundle URLs expire quickly, so the app fetches a fresh one after sign-in.
  const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#09090b;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#18181b;border:1px solid rgba(255,255,255,0.1);border-radius:16px;">
<tr><td style="padding:28px;color:#d4d4d8;line-height:1.6;">
<p style="margin:0 0 6px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#a1a1aa;">B.Y.O.M Plugins</p>
<h1 style="margin:0 0 16px;font-size:22px;color:#ffffff;">Your ${name} license is approved</h1>
<p style="margin:0 0 14px;">Hi ${greeting}, thank you for your payment. Your serial key is:</p>
<p style="margin:0 0 22px;font-family:'Courier New',monospace;font-size:20px;letter-spacing:2px;color:#ffffff;">${key}</p>
<p style="margin:0 0 22px;"><a href="${escapeHtml(unlockUrl)}" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#ffffff;color:#09090b;font-weight:bold;text-decoration:none;">Unlock ${name} Now</a></p>
<p style="margin:0 0 18px;">${name} installs automatically in your BYOM desktop app once it is unlocked. You can also enter the key manually under Plugins &gt; Plugin Hub.</p>
<p style="margin:0;font-size:12px;color:#a1a1aa;">Keep this key private. It can be activated on one account.</p>
</td></tr>
</table>
</body></html>`
  const text = [
    `Your ${plugin.name} license is approved.`,
    '',
    `Hi ${buyerName}, thank you for your payment. Your serial key is: ${serialKey}`,
    '',
    `Unlock ${plugin.name} now: ${unlockUrl}`,
    '',
    `${plugin.name} installs automatically in your BYOM desktop app once it is unlocked. You can also enter the key under Plugins > Plugin Hub.`,
    '',
    'Keep this key private. It can be activated on one account.',
  ].join('\n')

  const response = await fetch(RESEND_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: fromEmail, to: [to], subject: `Your ${plugin.name} serial key`, html, text }),
  })
  if (!response.ok) {
    const result = await response.json().catch(() => ({}))
    return { ok: false as const, error: result.message || `Resend responded with ${response.status}` }
  }
  return { ok: true as const }
}

async function handleApproveEftRequest(input: Input, _caller: Caller, service: SupabaseClient) {
  if (typeof input.request_id !== 'string' || !UUID_PATTERN.test(input.request_id)) return errorResponse('request_id is required.', 400)

  const { data: row, error: loadError } = await service
    .from('plugin_purchase_requests')
    .select(PURCHASE_COLUMNS)
    .eq('id', input.request_id)
    .maybeSingle()
  if (loadError) return errorResponse('Could not load the purchase request.', 500)
  if (!row) return errorResponse('Purchase request not found.', 404)
  const request = row as unknown as PurchaseRow
  if (request.status !== 'pending') return errorResponse('Only pending requests can be approved.', 409)

  const plugin = await loadPluginById(service, request.plugin_id)
  if (!plugin) return errorResponse('Plugin not found', 404)

  let owner: { id: string } | null = null
  try {
    owner = await confirmedUserForEmail(service, request.buyer_email)
  } catch (error) {
    console.error('buyer account lookup failed', { error: errorMessage(error) })
  }

  const issued = await insertWithSerialKeys(service, keyPrefix(plugin.slug), [{
    plugin_id: plugin.id,
    status: 'available',
    owner_user_id: owner?.id ?? null,
    buyer_email: request.buyer_email,
  }])
  if (!issued.ok) {
    console.error('approve key insert failed', { requestId: request.id, error: errorMessage(issued.error) })
    return errorResponse('Could not issue the serial key.', 500)
  }
  const license = issued.licenses[0]

  const { data: updated, error: updateError } = await service
    .from('plugin_purchase_requests')
    .update({ status: 'approved', license_id: license.id, user_id: owner?.id ?? null, reviewed_at: new Date().toISOString() })
    .eq('id', request.id)
    .eq('status', 'pending')
    .select(PURCHASE_COLUMNS)
    .maybeSingle()
  if (updateError || !updated) {
    // Roll back the key so a failed review leaves no orphan license.
    await service.from('plugin_licenses').delete().eq('id', license.id)
    return errorResponse('The request changed while approving. Reload and try again.', 409)
  }

  const warnings: string[] = []
  const emailResult = await sendLicenseEmail(plugin, license.serial_key ?? '', request.buyer_name, request.buyer_email)
  if (!emailResult.ok) {
    console.error('approval email failed', { requestId: request.id, error: emailResult.error })
    warnings.push(`The approval email was not sent: ${emailResult.error}`)
  }
  if (owner) await notifyLicenseIssued(service, owner.id, plugin, license)

  return json({
    ok: true,
    request: publicPurchase(updated as unknown as PurchaseRow),
    license: publicLicense(license),
    email_sent: emailResult.ok,
    warnings,
  })
}

async function handleRejectEftRequest(input: Input, _caller: Caller, service: SupabaseClient) {
  if (typeof input.request_id !== 'string' || !UUID_PATTERN.test(input.request_id)) return errorResponse('request_id is required.', 400)
  const { data, error } = await service
    .from('plugin_purchase_requests')
    .update({ status: 'rejected', reviewed_at: new Date().toISOString() })
    .eq('id', input.request_id)
    .eq('status', 'pending')
    .select(PURCHASE_COLUMNS)
    .maybeSingle()
  if (error) return errorResponse('Could not reject the request.', 500)
  if (!data) return errorResponse('Pending request not found.', 404)
  return json({ ok: true, request: publicPurchase(data as unknown as PurchaseRow) })
}

// Admin unlock for a signed-up user, without a serial key. Reuses the user's open license when there is one.
async function handleAdminGrantPlugin(input: Input, _caller: Caller, service: SupabaseClient) {
  if (typeof input.target_user_id !== 'string' || !UUID_PATTERN.test(input.target_user_id)) return errorResponse('target_user_id is required.', 400)
  if (typeof input.plugin_id !== 'string' || !UUID_PATTERN.test(input.plugin_id)) return errorResponse('plugin_id is required.', 400)
  const plugin = await loadPluginById(service, input.plugin_id)
  if (!plugin) return errorResponse('Plugin not found', 404)
  const { data: targetData, error: targetError } = await service.auth.admin.getUserById(input.target_user_id)
  if (targetError || !targetData.user) return errorResponse('User not found', 404)
  const target = targetData.user
  const email = (target.email ?? '').trim().toLowerCase()

  const open = await openLicenseFor(service, plugin.id, target.id)
  if (open?.status === 'active') return json({ ok: true, status: 'active', plugin: publicPlugin(plugin), license: publicLicense(open) })

  const activatedAt = new Date().toISOString()
  let license: LicenseRow | null = null
  if (open) {
    // A pending order has no key yet, and an active license needs one, so the grant issues a key here.
    const { data, error } = await service
      .from('plugin_licenses')
      .update({
        status: 'active',
        owner_user_id: target.id,
        serial_key: generateSerialKey(keyPrefix(plugin.slug)),
        activated_at: activatedAt,
      })
      .eq('id', open.id)
      .eq('status', 'pending')
      .select(LICENSE_COLUMNS)
      .maybeSingle()
    if (error || !data) return errorResponse('Could not unlock the plugin for this user.', 500)
    license = data as LicenseRow
  } else {
    const result = await insertWithSerialKeys(service, keyPrefix(plugin.slug), [
      { plugin_id: plugin.id, status: 'active', owner_user_id: target.id, buyer_email: email, activated_at: activatedAt },
    ])
    if (!result.ok) {
      console.error('admin_grant_plugin failed', { pluginId: plugin.id, error: errorMessage(result.error) })
      return errorResponse('Could not unlock the plugin for this user.', 500)
    }
    license = result.licenses[0]
  }

  await insertNotification(service, {
    user_id: target.id,
    category: 'system',
    title: `${plugin.name} has been unlocked`,
    body: `An admin unlocked ${plugin.name} for your account. It installs automatically in the BYOM desktop app.`,
    payload: {
      sender: OFFICIAL_SENDER,
      category: 'Plugins',
      audience: 'user',
      kind: 'plugin:unlocked',
      plugin_id: plugin.id,
      plugin_slug: plugin.slug,
      license_id: license.id,
      route: '/plugins/hub',
    },
  })
  return json({ ok: true, status: 'active', plugin: publicPlugin(plugin), license: publicLicense(license) })
}

// Revokes the user's open license for a plugin. The row is kept with status 'revoked', so sync and activation stop serving it.
async function handleAdminRevokePlugin(input: Input, _caller: Caller, service: SupabaseClient) {
  if (typeof input.target_user_id !== 'string' || !UUID_PATTERN.test(input.target_user_id)) return errorResponse('target_user_id is required.', 400)
  if (typeof input.plugin_id !== 'string' || !UUID_PATTERN.test(input.plugin_id)) return errorResponse('plugin_id is required.', 400)
  const { data, error } = await service
    .from('plugin_licenses')
    .update({ status: 'revoked' })
    .eq('plugin_id', input.plugin_id)
    .eq('owner_user_id', input.target_user_id)
    .in('status', ['pending', 'active'])
    .select(LICENSE_COLUMNS)
    .maybeSingle()
  if (error) return errorResponse('Could not revoke the plugin.', 500)
  if (!data) return errorResponse('This user has no active access to revoke.', 404)
  return json({ ok: true, license: publicLicense(data as LicenseRow) })
}

const ADMIN_ACTIONS: Record<string, Handler> = {
  generate_keys: handleGenerateKeys,
  list_licenses: handleListLicenses,
  confirm_order: handleConfirmOrder,
  revoke_key: handleRevokeKey,
  admin_grant_plugin: handleAdminGrantPlugin,
  admin_revoke_plugin: handleAdminRevokePlugin,
  list_purchase_requests: handleListPurchaseRequests,
  approve_eft_request: handleApproveEftRequest,
  reject_eft_request: handleRejectEftRequest,
}

const USER_ACTIONS: Record<string, Handler> = {
  claim_or_purchase: handleClaimOrPurchase,
  activate_key: handleActivateKey,
  my_licenses: handleMyLicenses,
}

const GUEST_ACTIONS: Record<string, GuestHandler> = {
  submit_eft_request: handleSubmitEftRequest,
}

async function route(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response('ok', { status: 200, headers: CORS_HEADERS })
  if (request.method !== 'POST') return errorResponse('Method not allowed', 405)

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return errorResponse('Request body must be JSON.', 400)
  }
  const input = (typeof body === 'object' && body !== null ? body : {}) as Input
  const action = typeof input.action === 'string' ? input.action : ''
  const service = serviceClientFor()

  const guestHandler = GUEST_ACTIONS[action]
  if (guestHandler) {
    // The anon key is sent by the browser, so a failed check here simply means a guest.
    const optional = await authenticate(request)
    return guestHandler(input, optional.ok ? optional.caller : null, service)
  }

  const auth = await authenticate(request)
  if (!auth.ok) return auth.response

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
