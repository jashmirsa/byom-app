// Shared contract for `.byom-plugin` bundles (a ZIP archive with a manifest.json at its root).
// Pure TypeScript with no Deno or Node APIs, so the Edge Function and the web/Electron client can both import it.

export type PluginPlatform = 'desktop-only' | 'all'

export interface PluginManifest {
  id: string
  name: string
  version: string
  platform: PluginPlatform
  sidebar: {
    label: string
    icon: string
    route: string
    order: number
  }
  entry: {
    renderer: string
    worker?: string
  }
  announcement: {
    title: string
    body: string
  }
}

export type PluginManifestValidation =
  | { ok: true; manifest: PluginManifest }
  | { ok: false; errors: string[] }

const ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,63}$/
const SEMVER_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/
const ROUTE_PATTERN = /^\/[A-Za-z0-9/_-]*$/
const PLATFORMS: readonly PluginPlatform[] = ['desktop-only', 'all']

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

// Returns the trimmed string, or '' when the value is missing or longer than max.
function boundedText(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  return trimmed.length <= max ? trimmed : ''
}

// Zip entries must stay inside the archive: no absolute paths, backslashes or parent-directory segments.
export function isSafeBundlePath(path: string): boolean {
  if (!path || path.startsWith('/') || path.includes('\\') || /^[A-Za-z]:/.test(path)) return false
  return !path.split('/').some((segment) => segment === '..' || segment === '')
}

export function validatePluginManifest(input: unknown): PluginManifestValidation {
  const errors: string[] = []
  if (!isRecord(input)) return { ok: false, errors: ['manifest.json must contain a JSON object.'] }

  const id = boundedText(input.id, 64)
  if (!ID_PATTERN.test(id)) errors.push('id must be 2-64 lowercase letters, digits or hyphens.')

  const name = boundedText(input.name, 80)
  if (!name) errors.push('name is required (max 80 characters).')

  const version = boundedText(input.version, 40)
  if (!SEMVER_PATTERN.test(version)) errors.push('version must be semver, for example 1.0.0.')

  const platform = input.platform as PluginPlatform
  if (!PLATFORMS.includes(platform)) errors.push('platform must be "desktop-only" or "all".')

  const sidebar = isRecord(input.sidebar) ? input.sidebar : {}
  const label = boundedText(sidebar.label, 40)
  if (!label) errors.push('sidebar.label is required (max 40 characters).')
  const icon = boundedText(sidebar.icon, 60)
  if (!icon) errors.push('sidebar.icon is required (a lucide-react icon name).')
  const route = boundedText(sidebar.route, 120)
  if (!ROUTE_PATTERN.test(route)) errors.push('sidebar.route must be an absolute in-app path such as /plugins/dj-studio.')
  const order = sidebar.order
  if (typeof order !== 'number' || !Number.isInteger(order) || order < 0 || order > 999) {
    errors.push('sidebar.order must be an integer from 0 to 999.')
  }

  const entry = isRecord(input.entry) ? input.entry : {}
  const renderer = boundedText(entry.renderer, 200)
  if (!renderer || !isSafeBundlePath(renderer)) errors.push('entry.renderer must be a relative path inside the bundle.')
  let worker: string | undefined
  if (entry.worker !== undefined) {
    worker = boundedText(entry.worker, 200)
    if (!worker || !isSafeBundlePath(worker)) errors.push('entry.worker must be a relative path inside the bundle when set.')
  }

  const announcement = isRecord(input.announcement) ? input.announcement : {}
  const title = boundedText(announcement.title, 120)
  if (!title) errors.push('announcement.title is required (max 120 characters).')
  const body = boundedText(announcement.body, 1000)
  if (!body) errors.push('announcement.body is required (max 1000 characters).')

  if (errors.length) return { ok: false, errors }

  return {
    ok: true,
    manifest: {
      id,
      name,
      version,
      platform,
      sidebar: { label, icon, route, order: order as number },
      entry: worker ? { renderer, worker } : { renderer },
      announcement: { title, body },
    },
  }
}
