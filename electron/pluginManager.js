import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import { unzipSync } from 'fflate'

// Plugins are served from userData/plugins/<slug>/<version>/ through this scheme, never from a file:// URL.
export const PLUGIN_SCHEME = 'byom-plugin'
export const PLUGIN_SCHEME_PRIVILEGES = {
  scheme: PLUGIN_SCHEME,
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: false },
}

// Adds byom-plugin: to the frame-src of an enforced CSP policy. Uses frame-src if present, otherwise the
// child-src/default-src fallback so other frame sources keep working. A policy with no frame controls is returned unchanged.
export function allowPluginFrameSource(policy) {
  const directives = policy.split(';').map((directive) => directive.trim()).filter(Boolean)
  const nameOf = (directive) => directive.split(/\s+/)[0].toLowerCase()
  const indexOf = (name) => directives.findIndex((directive) => nameOf(directive) === name)

  let index = indexOf('frame-src')
  let sources
  if (index >= 0) {
    sources = directives[index].split(/\s+/).slice(1)
  } else {
    const fallback = ['child-src', 'default-src'].map(indexOf).find((found) => found >= 0)
    if (fallback === undefined || fallback < 0) return policy
    sources = directives[fallback].split(/\s+/).slice(1)
    index = directives.length
    directives.push('frame-src')
  }

  // 'none' cannot be combined with other sources, so it is dropped when a source is added.
  if (sources.includes("'none'")) sources = []
  if (!sources.includes(`${PLUGIN_SCHEME}:`)) sources = [...sources, `${PLUGIN_SCHEME}:`]
  directives[index] = ['frame-src', ...sources].join(' ')
  return directives.join('; ')
}

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/
const VERSION_PATTERN = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/
const SHA256_PATTERN = /^[a-f0-9]{64}$/
const SIGNED_BUNDLE_PATH = '/storage/v1/object/sign/plugin-bundles/'
const MAX_PLUGINS = 50
const MAX_BUNDLE_BYTES = 50 * 1024 * 1024
const MAX_UNPACKED_BYTES = 150 * 1024 * 1024
const REGISTRY_FILE = 'registry.json'

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

// Plugin pages get no network access. They can only talk to the host page through postMessage.
const PLUGIN_CSP = "default-src 'self' byom-plugin:; script-src 'self' byom-plugin:; style-src 'self' 'unsafe-inline' byom-plugin:; img-src 'self' data: blob: byom-plugin:; font-src 'self' byom-plugin:; connect-src 'self' byom-plugin: byom-media:; media-src 'self' blob: byom-media:; frame-src 'none'; object-src 'none'; base-uri 'none'"

function isSafeArchivePath(name) {
  if (!name || name.startsWith('/') || name.includes('\\') || name.includes('\0') || /^[a-zA-Z]:/.test(name)) return false
  return name.split('/').every((part) => part !== '..' && part !== '.')
}

function isTrustedBundleUrl(rawUrl) {
  try {
    const url = new URL(rawUrl)
    return url.protocol === 'https:' && url.pathname.includes(SIGNED_BUNDLE_PATH)
  } catch {
    return false
  }
}

function validateEntry(entry, { requireTrustedUrl = true } = {}) {
  if (typeof entry?.slug !== 'string' || !SLUG_PATTERN.test(entry.slug)) return 'Invalid plugin slug.'
  if (typeof entry.version !== 'string' || !VERSION_PATTERN.test(entry.version)) return `Invalid version for ${entry.slug}.`
  if (typeof entry.sha256_hash !== 'string' || !SHA256_PATTERN.test(entry.sha256_hash)) return `Invalid hash for ${entry.slug}.`
  if (requireTrustedUrl && !isTrustedBundleUrl(entry.download_url)) return `Untrusted download URL for ${entry.slug}.`
  return null
}

async function exists(path) {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

function encodePath(relativePath) {
  return relativePath.split('/').map(encodeURIComponent).join('/')
}

// Owns the on-disk plugin store. The Electron-specific pieces (userData path, fetch, protocol) are injected by main.js.
export function createPluginManager({ pluginsRoot, fetchImpl = fetch }) {
  const registryPath = join(pluginsRoot, REGISTRY_FILE)
  let registry = null
  let queue = Promise.resolve()

  const enqueue = (task) => {
    const run = queue.then(task, task)
    queue = run.catch(() => {})
    return run
  }

  async function ensureLoaded() {
    if (registry) return registry
    try {
      registry = JSON.parse(await readFile(registryPath, 'utf8'))
    } catch {
      registry = {}
    }
    return registry
  }

  async function saveRegistry() {
    await mkdir(pluginsRoot, { recursive: true })
    const temporary = `${registryPath}.tmp`
    await writeFile(temporary, JSON.stringify(registry, null, 2), 'utf8')
    await rename(temporary, registryPath)
  }

  async function downloadBundle(entry) {
    const response = await fetchImpl(entry.downloadUrl)
    if (!response.ok) throw new Error(`Download failed with status ${response.status}.`)
    const bytes = new Uint8Array(await response.arrayBuffer())
    if (bytes.length > MAX_BUNDLE_BYTES) throw new Error('Plugin bundle is larger than 50 MB.')
    const digest = createHash('sha256').update(bytes).digest('hex')
    if (digest !== entry.sha256_hash) throw new Error('Plugin bundle failed the SHA-256 check.')
    return bytes
  }

  function extractArchive(bytes, entry) {
    let unpacked = 0
    const files = unzipSync(bytes, {
      filter: (file) => {
        unpacked += file.size
        if (unpacked > MAX_UNPACKED_BYTES) throw new Error('Plugin bundle expands beyond the allowed size.')
        if (!file.name.endsWith('/') && !isSafeArchivePath(file.name)) throw new Error(`Unsafe path in plugin bundle: ${file.name}`)
        return true
      },
    })
    const manifestBytes = files['manifest.json']
    if (!manifestBytes) throw new Error('Plugin bundle has no manifest.json at its root.')
    const manifest = JSON.parse(new TextDecoder().decode(manifestBytes))
    if (manifest.id !== entry.slug) throw new Error(`Bundle manifest id "${manifest.id}" does not match ${entry.slug}.`)
    if (manifest.version !== entry.version) throw new Error(`Bundle version ${manifest.version} does not match ${entry.version}.`)
    if (manifest.platform !== 'desktop-only' && manifest.platform !== 'all') throw new Error('Bundle platform is invalid.')
    const renderer = manifest.entry?.renderer
    if (typeof renderer !== 'string' || !isSafeArchivePath(renderer) || !files[renderer]) {
      throw new Error('Bundle renderer entry is missing or outside the bundle.')
    }
    return { files, manifest, renderer }
  }

  async function installEntry(entry) {
    await installVerifiedBytes(entry, await downloadBundle(entry))
  }

  async function installVerifiedBytes(entry, bytes) {
    const { files, manifest, renderer } = extractArchive(bytes, entry)

    const slugRoot = join(pluginsRoot, entry.slug)
    const versionRoot = join(slugRoot, entry.version)
    const staging = `${versionRoot}.staging-${process.pid}-${Date.now()}`
    await rm(staging, { recursive: true, force: true })
    for (const [name, content] of Object.entries(files)) {
      if (name.endsWith('/')) continue
      const target = join(staging, ...name.split('/'))
      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, content)
    }
    await rm(versionRoot, { recursive: true, force: true })
    await rename(staging, versionRoot)

    const previous = registry[entry.slug]
    registry[entry.slug] = {
      version: entry.version,
      sha256_hash: entry.sha256_hash,
      name: manifest.name,
      platform: manifest.platform,
      sidebar: manifest.sidebar,
      renderer,
      manifest,
    }
    if (previous && previous.version !== entry.version) {
      await rm(join(slugRoot, previous.version), { recursive: true, force: true })
    }
  }

  // Installs a bundle the user supplied directly (from the Install page). The bytes must match the expected SHA-256.
  function installBundle({ entry, bytes }) {
    return enqueue(async () => {
      await ensureLoaded()
      const problem = validateEntry({ ...entry, download_url: entry?.download_url ?? '' }, { requireTrustedUrl: false })
      if (problem) throw new Error(problem)
      const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
      if (data.length > MAX_BUNDLE_BYTES) throw new Error('Plugin bundle is larger than 50 MB.')
      const digest = createHash('sha256').update(data).digest('hex')
      if (digest !== entry.sha256_hash) throw new Error('Plugin bundle failed the SHA-256 check.')
      await installVerifiedBytes(entry, data)
      await saveRegistry()
      return { installed: listInstalled() }
    })
  }

  async function removeInstall(slug) {
    await rm(join(pluginsRoot, slug), { recursive: true, force: true })
    delete registry[slug]
  }

  function listInstalled() {
    return Object.entries(registry ?? {}).map(([slug, item]) => ({
      slug,
      name: item.name,
      version: item.version,
      platform: item.platform,
      sidebar: item.sidebar,
      entryUrl: `${PLUGIN_SCHEME}://${slug}/${item.version}/${encodePath(item.renderer)}`,
    }))
  }

  // entries: the plugins-sync response rows. Installs missing or changed versions, then removes anything no longer enabled.
  function sync(entries) {
    return enqueue(async () => {
      await ensureLoaded()
      if (!Array.isArray(entries) || entries.length > MAX_PLUGINS) throw new Error('Invalid plugin list.')

      const errors = []
      const wanted = new Map()
      for (const entry of entries) {
        const problem = validateEntry(entry)
        if (problem) errors.push({ slug: entry?.slug ?? null, error: problem })
        else wanted.set(entry.slug, { slug: entry.slug, version: entry.version, sha256_hash: entry.sha256_hash, downloadUrl: entry.download_url })
      }

      for (const entry of wanted.values()) {
        const current = registry[entry.slug]
        const versionRoot = join(pluginsRoot, entry.slug, entry.version)
        if (current?.version === entry.version && current.sha256_hash === entry.sha256_hash && (await exists(versionRoot))) continue
        try {
          await installEntry(entry)
        } catch (error) {
          console.error('Plugin install failed:', entry.slug, error)
          errors.push({ slug: entry.slug, error: error.message })
        }
      }

      for (const slug of Object.keys(registry)) {
        if (!wanted.has(slug)) await removeInstall(slug)
      }
      await saveRegistry()
      return { installed: listInstalled(), errors }
    })
  }

  // Serves only the active version of an installed plugin. Anything else is a 404.
  async function handleRequest(rawUrl) {
    await ensureLoaded()
    const notFound = () => new Response('Not found', { status: 404 })
    let url
    let segments
    try {
      url = new URL(rawUrl)
      segments = url.pathname.split('/').filter(Boolean).map((part) => decodeURIComponent(part))
    } catch {
      return notFound()
    }
    const [version, ...rest] = segments
    const item = registry[url.hostname]
    if (!item || !version || version !== item.version) return notFound()
    if (rest.some((part) => part.includes('\\') || part.includes('\0'))) return notFound()

    const versionRoot = resolve(pluginsRoot, url.hostname, version)
    const requested = rest.length ? rest : [item.renderer]
    const filePath = resolve(versionRoot, ...requested)
    if (!filePath.startsWith(versionRoot + sep)) return notFound()

    let content
    try {
      content = await readFile(filePath)
    } catch {
      return notFound()
    }
    const extension = filePath.slice(filePath.lastIndexOf('.')).toLowerCase()
    const headers = {
      'Content-Type': CONTENT_TYPES[extension] ?? 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-cache',
    }
    if (extension === '.html') headers['Content-Security-Policy'] = PLUGIN_CSP
    return new Response(content, { headers })
  }

  return {
    sync,
    installBundle,
    listInstalled: () => enqueue(async () => {
      await ensureLoaded()
      return listInstalled()
    }),
    handleRequest,
  }
}
