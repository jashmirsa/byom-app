// Desktop sync: returns every enabled plugin with a fresh signed download URL.
// Deploy with: supabase functions deploy plugins-sync
// GET /functions/v1/plugins-sync with the user's access token.
// Runs as the caller, so RLS on public.plugins and the plugin-bundles storage policy decide what is visible.
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
}

const BUCKET = 'plugin-bundles'
const SIGNED_URL_TTL_SECONDS = 300

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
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

async function route(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response('ok', { status: 200, headers: CORS_HEADERS })
  if (request.method !== 'GET') return json({ ok: false, error: 'Method not allowed' }, 405)

  const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return json({ ok: false, error: 'Missing authorization token' }, 401)

  const userClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: userData, error: authError } = await userClient.auth.getUser(token)
  if (authError || !userData.user) return json({ ok: false, error: 'Invalid or expired session' }, 401)

  const { data: rows, error: listError } = await userClient
    .from('plugins')
    .select('id, slug, name, version, bundle_url, sha256_hash, manifest_json, pricing_type')
    .eq('is_enabled', true)
    .not('bundle_url', 'is', null)
    .order('slug')
  if (listError) return json({ ok: false, error: 'Could not load plugins' }, 500)

  // Paid plugins sync for callers holding an active license, matched by owner or by a confirmed purchase email.
  // The service client is used because the owner-only RLS policy cannot see email matches.
  const email = userData.user.email?.trim().toLowerCase() ?? ''
  const serviceClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const licenseQuery = () => serviceClient.from('plugin_licenses').select('plugin_id').eq('status', 'active')
  const byOwner = await licenseQuery().eq('owner_user_id', userData.user.id)
  const byEmail = userData.user.email_confirmed_at && email
    ? await licenseQuery().ilike('buyer_email', email.replace(/[\\%_]/g, (char) => `\\${char}`))
    : { data: [], error: null }
  if (byOwner.error || byEmail.error) return json({ ok: false, error: 'Could not load licenses' }, 500)
  const licensedIds = new Set([...(byOwner.data ?? []), ...(byEmail.data ?? [])].map((license) => license.plugin_id))

  const plugins = []
  for (const row of (rows ?? []).filter((plugin) => plugin.pricing_type !== 'paid' || licensedIds.has(plugin.id))) {
    const { data: signed, error: signError } = await userClient.storage
      .from(BUCKET)
      .createSignedUrl(row.bundle_url, SIGNED_URL_TTL_SECONDS)
    if (signError || !signed) {
      console.error('signed url failed', { pluginId: row.id, error: signError?.message })
      return json({ ok: false, error: `Could not sign the download URL for ${row.slug}` }, 500)
    }
    plugins.push({
      id: row.id,
      slug: row.slug,
      name: row.name,
      version: row.version,
      sha256_hash: row.sha256_hash,
      manifest: row.manifest_json,
      download_url: signed.signedUrl,
      expires_in: SIGNED_URL_TTL_SECONDS,
    })
  }

  return json({ ok: true, plugins, fetched_at: new Date().toISOString() })
}

Deno.serve(async (request) => {
  try {
    return withCors(await route(request), request)
  } catch (error) {
    console.error('plugins-sync unhandled error', error)
    return withCors(json({ ok: false, error: 'Unexpected server error' }, 500), request)
  }
})

