import { unzipSync } from 'fflate'
import { supabase } from './supabase'
import { validatePluginManifest } from '../../supabase/functions/_shared/pluginManifest'

export const PLUGIN_BUNDLE_EXTENSIONS = ['.byom-plugin', '.zip']

const PLUGIN_BUCKET = 'plugin-bundles'
const MAX_BUNDLE_BYTES = 50 * 1024 * 1024
const MAX_MANIFEST_BYTES = 64 * 1024

const PLUGIN_COLUMNS =
  'id, slug, name, version, sha256_hash, manifest_json, is_enabled, created_at, updated_at, tagline, description, features, logo_url, insignia_url, preview_image_url, pricing_type, price_zar, price_usd, is_published_public, banner_image_url, logo_scale, banner_gradient_opacity, release_status, sort_order, show_in_hub'
const STORE_COLUMNS =
  'id, slug, name, version, tagline, description, features, logo_url, insignia_url, preview_image_url, pricing_type, price_zar, price_usd, platform, banner_image_url, logo_scale, banner_gradient_opacity, release_status, sort_order, show_in_hub, is_published_public'
const PLUGIN_MEDIA_BUCKET = 'plugin-media'
const PLUGIN_MEDIA_MAX_BYTES = 2 * 1024 * 1024
const PLUGIN_MEDIA_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/svg+xml': 'svg' }

// Refresh-token rotation means parallel refreshSession() calls invalidate each other, so refreshes are
// only attempted near expiry and share one in-flight request.
const TOKEN_REFRESH_WINDOW_MS = 60 * 1000
let inflightRefresh = null

function refreshOnce() {
  if (!inflightRefresh) {
    inflightRefresh = supabase.auth.refreshSession().finally(() => {
      inflightRefresh = null
    })
  }
  return inflightRefresh
}

const SIGN_IN_AGAIN = 'Please sign out and sign back in to refresh your session.'

// Sends the access token explicitly. Signed-out visitors get no header and the anon key is used, which the guest actions accept.
// required: true makes a missing session an explicit sign-in error instead of an anonymous request.
async function authOptions({ required = false } = {}) {
  const { data } = await supabase.auth.getSession()
  const session = data.session
  if (!session) {
    if (required) throw new Error(SIGN_IN_AGAIN)
    return {}
  }

  const expiresSoon = !session.expires_at || session.expires_at * 1000 - Date.now() < TOKEN_REFRESH_WINDOW_MS
  if (!expiresSoon) return { headers: { Authorization: `Bearer ${session.access_token}` } }

  const { data: refreshed, error } = await refreshOnce().catch((err) => ({ data: null, error: err }))
  const token = refreshed?.session?.access_token
  if (token) return { headers: { Authorization: `Bearer ${token}` } }
  if (session.expires_at * 1000 > Date.now()) return { headers: { Authorization: `Bearer ${session.access_token}` } }
  throw new Error(error?.message ? `${SIGN_IN_AGAIN} (${error.message})` : SIGN_IN_AGAIN)
}


// supabase-js hides the function's JSON error behind error.context; surface the message the function returned.
async function invokeError(error) {
  const body = await error?.context?.json?.().catch(() => null)
  return new Error(body?.error || error?.message || 'Plugin request failed.')
}

export async function sha256Hex(buffer) {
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
    ...(await authOptions()),
    body: { action: 'upsert', manifest, bundle_url: bundlePath, sha256_hash: sha256 },
  })
  if (error) throw await invokeError(error)
  return data
}

export async function setPluginEnabled(pluginId, enabled) {
  const { data, error } = await supabase.functions.invoke(`plugins-admin/plugins/${pluginId}/toggle`, {
    ...(await authOptions()),
    method: 'PATCH',
    body: { enabled },
  })
  if (error) throw await invokeError(error)
  return data
}

export async function deletePlugin(pluginId) {
  const { data, error } = await supabase.functions.invoke(`plugins-admin/plugins/${pluginId}`, {
    ...(await authOptions()),
    method: 'DELETE',
  })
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

// Public storefront listings. Reads the plugin_store_listings view, which never exposes bundle paths.
export async function fetchStoreListings() {
  const { data, error } = await supabase.from('plugin_store_listings').select(STORE_COLUMNS).order('name')
  if (error) throw error
  return data ?? []
}

// Admin: saves storefront fields. The plugins RLS policy limits writes to admins.
export async function updatePluginStorefront(pluginId, fields) {
  const { data, error } = await supabase.from('plugins').update(fields).eq('id', pluginId).select(PLUGIN_COLUMNS).single()
  if (error) throw error
  return data
}

// Admin: creates a product card without a bundle (for example a Coming Soon teaser). Available cards need a bundle upload first.
export async function createPluginCard({ name, releaseStatus }) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'plugin'
  const slug = `${base}-${Math.random().toString(36).slice(2, 7)}`
  const { data, error } = await supabase
    .from('plugins')
    .insert({ slug, name, version: '0.0.0', release_status: releaseStatus, is_enabled: false, show_in_hub: true })
    .select(PLUGIN_COLUMNS)
    .single()
  if (error) throw error
  return data
}

// Admin: uploads a logo, insignia or preview image to the public plugin-media bucket.
export async function uploadPluginMedia(file, slug, kind) {
  if (!PLUGIN_MEDIA_TYPES[file.type]) throw new Error('Use a PNG, JPEG, WebP or SVG image.')
  if (file.size > PLUGIN_MEDIA_MAX_BYTES) throw new Error('Images must be 2 MB or smaller.')
  const path = `${slug}/${kind}-${Date.now()}.${PLUGIN_MEDIA_TYPES[file.type]}`
  const { error } = await supabase.storage.from(PLUGIN_MEDIA_BUCKET).upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw new Error(`Could not upload the image: ${error.message}`)
  return supabase.storage.from(PLUGIN_MEDIA_BUCKET).getPublicUrl(path).data.publicUrl
}

// Licensing actions. The plugins-license function checks the caller's role itself. Only the guest EFT submission works signed out.
const GUEST_LICENSE_ACTIONS = new Set(['submit_eft_request'])

async function invokeLicense(body) {
  const required = !GUEST_LICENSE_ACTIONS.has(body?.action)
  const { data, error } = await supabase.functions.invoke('plugins-license', { ...(await authOptions({ required })), body })
  if (error) throw await invokeError(error)
  if (!data?.ok) throw new Error(data?.error || 'Plugin license request failed.')
  return data
}

// Auth failures from plugins-license (or the session check) fall back to the admin's own authenticated table access.
// plugin_licenses has an admin-only write policy (is_admin()), so the same session passes RLS when the JWT is valid.
const AUTH_ERROR_PATTERN = /Invalid or expired session|Missing authorization|session expired/i

async function withDirectFallback(edgeCall, directCall) {
  try {
    return await edgeCall()
  } catch (error) {
    if (!AUTH_ERROR_PATTERN.test(error?.message ?? '')) throw error
    return directCall()
  }
}

const LICENSE_COLUMNS = 'id, plugin_id, serial_key, status, owner_user_id, buyer_email, activated_at, created_at'
const SERIAL_KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

// Same key shape as plugins-license: PREFIX-XXXX-XXXX-XXXX-XXXX.
function generateSerialKeyLocally(slug) {
  const prefix = slug.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 8)
  const segment = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(4)), (byte) => SERIAL_KEY_ALPHABET[byte % SERIAL_KEY_ALPHABET.length]).join('')
  return [prefix.length >= 2 ? prefix : 'BYOM', segment(), segment(), segment(), segment()].join('-')
}

async function directGrantPluginAccess(userId, pluginId) {
  const { data: plugin, error: pluginError } = await supabase.from('plugins').select('id, slug').eq('id', pluginId).maybeSingle()
  if (pluginError) throw pluginError
  if (!plugin) throw new Error('Plugin not found')

  const { data: open, error: openError } = await supabase
    .from('plugin_licenses')
    .select(LICENSE_COLUMNS)
    .eq('plugin_id', pluginId)
    .eq('owner_user_id', userId)
    .in('status', ['pending', 'active'])
    .maybeSingle()
  if (openError) throw openError
  if (open?.status === 'active') return open

  const activatedAt = new Date().toISOString()
  const serialKey = generateSerialKeyLocally(plugin.slug)
  const query = open
    ? supabase
        .from('plugin_licenses')
        .update({ status: 'active', owner_user_id: userId, serial_key: serialKey, activated_at: activatedAt })
        .eq('id', open.id)
        .eq('status', 'pending')
    : supabase.from('plugin_licenses').insert({ plugin_id: pluginId, status: 'active', owner_user_id: userId, serial_key: serialKey, activated_at: activatedAt })
  const { data, error } = await query.select(LICENSE_COLUMNS).single()
  if (error) throw new Error(`Could not unlock the plugin for this user: ${error.message}`)
  return data
}

async function directRevokePluginAccess(userId, pluginId) {
  const { data, error } = await supabase
    .from('plugin_licenses')
    .update({ status: 'revoked' })
    .eq('plugin_id', pluginId)
    .eq('owner_user_id', userId)
    .in('status', ['pending', 'active'])
    .select(LICENSE_COLUMNS)
    .maybeSingle()
  if (error) throw error
  if (!data) throw new Error('This user has no active access to revoke.')
  return { ok: true, license: data }
}

// Guest checkout: no sign-in required. Proof is uploaded first with uploadPaymentProof and passed as proofPath.
export function submitEftRequest({ pluginId, buyerName, buyerEmail, paymentReference, currency, proofPath }) {
  return invokeLicense({
    action: 'submit_eft_request',
    plugin_id: pluginId,
    buyer_name: buyerName,
    buyer_email: buyerEmail,
    payment_reference: paymentReference,
    currency,
    proof_path: proofPath || undefined,
  }).then((data) => data.request)
}

export function fetchPurchaseRequests(status) {
  return invokeLicense({ action: 'list_purchase_requests', status: status || undefined })
}

export function approveEftRequest(requestId) {
  return invokeLicense({ action: 'approve_eft_request', request_id: requestId })
}

export function rejectEftRequest(requestId) {
  return invokeLicense({ action: 'reject_eft_request', request_id: requestId })
}

// Bank details shown on the checkout modal. Anyone can read them; only admins can write.
export async function fetchPaymentSettings() {
  const { data, error } = await supabase.from('plugin_payment_settings').select('*').eq('id', 'default').maybeSingle()
  if (error) throw error
  return data ?? null
}

export async function savePaymentSettings(fields) {
  const { data, error } = await supabase
    .from('plugin_payment_settings')
    .upsert({ ...fields, id: 'default', updated_at: new Date().toISOString() })
    .select('*')
    .single()
  if (error) throw error
  return data
}

const PROOF_BUCKET = 'plugin-payment-proofs'
const PROOF_MAX_BYTES = 5 * 1024 * 1024
const PROOF_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf']

// Stores proof of payment under a random folder and returns the storage path for submitEftRequest.
export async function uploadPaymentProof(file) {
  if (!PROOF_TYPES.includes(file.type)) throw new Error('Upload a PNG, JPEG, WebP or PDF proof of payment.')
  if (file.size > PROOF_MAX_BYTES) throw new Error('Proof of payment must be 5 MB or smaller.')
  const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, '-').slice(-100) || 'proof'
  const path = `${crypto.randomUUID()}/${safeName}`
  const { error } = await supabase.storage.from(PROOF_BUCKET).upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw new Error(`Could not upload the proof of payment: ${error.message}`)
  return path
}

export function claimOrPurchasePlugin(pluginId, buyerEmail) {
  return invokeLicense({ action: 'claim_or_purchase', plugin_id: pluginId, buyer_email: buyerEmail })
}

export function activatePluginKey(serialKey, pluginId) {
  return invokeLicense({ action: 'activate_key', serial_key: serialKey, plugin_id: pluginId })
}

export function fetchMyPluginLicenses() {
  return invokeLicense({ action: 'my_licenses' }).then((data) => data.licenses ?? [])
}

export function generatePluginKeys(pluginId, count) {
  return invokeLicense({ action: 'generate_keys', plugin_id: pluginId, count }).then((data) => data.keys ?? [])
}

export function fetchPluginLicenses(pluginId) {
  return invokeLicense({ action: 'list_licenses', plugin_id: pluginId }).then((data) => data.licenses ?? [])
}

export function confirmPluginOrder(licenseId) {
  return invokeLicense({ action: 'confirm_order', license_id: licenseId })
}

export function revokePluginKey(licenseId) {
  return invokeLicense({ action: 'revoke_key', license_id: licenseId })
}

// Master unlock for a signed-up user, no serial key needed. Returns the license row.
export function grantPluginAccess(userId, pluginId) {
  return withDirectFallback(
    () => invokeLicense({ action: 'admin_grant_plugin', target_user_id: userId, plugin_id: pluginId }).then((data) => data.license),
    () => directGrantPluginAccess(userId, pluginId),
  )
}

export function revokePluginAccess(userId, pluginId) {
  return withDirectFallback(
    () => invokeLicense({ action: 'admin_revoke_plugin', target_user_id: userId, plugin_id: pluginId }),
    () => directRevokePluginAccess(userId, pluginId),
  )
}

// Open (pending or active) licenses keyed by owner user id, then plugin id. Used to show each user's unlock state.
export async function fetchAccessByUser(pluginIds) {
  const lists = await Promise.all(pluginIds.map((pluginId) => fetchPluginLicenses(pluginId)))
  const byUser = {}
  pluginIds.forEach((pluginId, index) => {
    for (const license of lists[index]) {
      if (!license.owner_user_id || (license.status !== 'active' && license.status !== 'pending')) continue
      if (!byUser[license.owner_user_id]) byUser[license.owner_user_id] = {}
      byUser[license.owner_user_id][pluginId] = license
    }
  })
  return byUser
}

const SERIAL_PREFIX = 'BYODJ'
const SERIAL_GROUP_SIZE = 4
const SERIAL_GROUP_COUNT = 4

// Formats typed input as BYODJ-XXXX-XXXX-XXXX-XXXX. Partial prefixes are kept as typed so backspacing stays natural.
export function formatSerialKeyInput(value) {
  const cleaned = String(value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (!cleaned) return ''
  if (cleaned.length <= SERIAL_PREFIX.length && SERIAL_PREFIX.startsWith(cleaned)) return cleaned
  const body = cleaned.startsWith(SERIAL_PREFIX) ? cleaned.slice(SERIAL_PREFIX.length) : cleaned
  const groupLength = SERIAL_GROUP_SIZE * SERIAL_GROUP_COUNT
  const groups = body.slice(0, groupLength).match(new RegExp(`.{1,${SERIAL_GROUP_SIZE}}`, 'g')) ?? []
  return [SERIAL_PREFIX, ...groups].join('-')
}

export function isCompleteSerialKey(value) {
  return new RegExp(`^${SERIAL_PREFIX}(-[A-Z2-9]{${SERIAL_GROUP_SIZE}}){${SERIAL_GROUP_COUNT}}$`).test(String(value ?? ''))
}

// Shows only the last group of a key, e.g. BYODJ-••••-••••-7Q1W.
export function maskSerialKey(serialKey) {
  if (!serialKey) return ''
  return `${SERIAL_PREFIX}-••••-••••-${String(serialKey).slice(-SERIAL_GROUP_SIZE)}`
}
