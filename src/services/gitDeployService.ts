import { platform } from '../utils/platform'

const HOOK_STORAGE_KEY = 'byom.deploy-hook-url.v1'
const DEFAULT_DEPLOY_HOOK_URL = (import.meta.env.VITE_DEPLOY_HOOK_URL ?? '').trim()

export type GitLogEntry = { line: string; stream?: string }
export type GitStatus = {
  ok: boolean
  branch: string
  isClean: boolean
  files: string[]
  error?: string | null
  repositoryRoot?: string
}
export type GitActionResult = { ok: boolean; error?: string | null; code?: number | null }
export type GitLogListener = (entry: GitLogEntry) => void

declare global {
  interface Window {
    electronAPI?: {
      isElectron?: boolean
      git?: {
        getStatus: () => Promise<GitStatus>
        selectRepository: () => Promise<{ ok: boolean; cancelled?: boolean; error?: string; repositoryRoot?: string }>
        pull: () => Promise<GitActionResult>
        pushLive: (commitMessage: string) => Promise<GitActionResult>
        onLog: (callback: GitLogListener) => () => void
      }
    }
  }
}

export function getDeployHookUrl() {
  try {
    const saved = window.localStorage.getItem(HOOK_STORAGE_KEY)
    if (saved !== null) return saved.trim()
  } catch {
    // Storage may be unavailable in private browsing or an embedded webview.
  }
  return DEFAULT_DEPLOY_HOOK_URL
}

export function saveDeployHookUrl(value: string) {
  const normalized = value.trim()
  try {
    if (normalized) window.localStorage.setItem(HOOK_STORAGE_KEY, normalized)
    else window.localStorage.removeItem(HOOK_STORAGE_KEY)
    return true
  } catch {
    return false
  }
}

export function subscribeToGitLogs(listener: GitLogListener) {
  return window.electronAPI?.git?.onLog(listener) ?? (() => {})
}

export async function getGitStatus(): Promise<GitStatus> {
  if (platform === 'windows-desktop' && window.electronAPI?.git) {
    return window.electronAPI.git.getStatus()
  }
  if (platform === 'android-app') {
    return { ok: true, branch: 'Remote deploy', isClean: true, files: [] }
  }
  return { ok: false, branch: 'Unavailable', isClean: false, files: [], error: 'Git deployment is available in the native app.' }
}

export async function selectGitRepository() {
  if (platform !== 'windows-desktop' || !window.electronAPI?.git) {
    return { ok: false, error: 'Selecting a local repository is only available in the Windows desktop app.' }
  }
  return window.electronAPI.git.selectRepository()
}

export async function pullLatest(): Promise<GitActionResult> {
  if (platform !== 'windows-desktop' || !window.electronAPI?.git) {
    return { ok: false, error: 'Pull Latest requires the Windows desktop app and a local Git checkout.' }
  }
  return window.electronAPI.git.pull()
}

export async function pushLive(commitMessage: string, onLog: GitLogListener): Promise<GitActionResult> {
  if (platform === 'windows-desktop' && window.electronAPI?.git) {
    return window.electronAPI.git.pushLive(commitMessage)
  }
  if (platform !== 'android-app') {
    return { ok: false, error: 'Push Live is available in the native app.' }
  }

  const hookUrl = getDeployHookUrl()
  if (!hookUrl) return { ok: false, error: 'Add and save the deploy hook URL before triggering a remote deploy.' }
  let parsedUrl: URL
  try {
    parsedUrl = new URL(hookUrl)
  } catch {
    return { ok: false, error: 'The deploy hook URL is not valid.' }
  }
  if (!['https:', 'http:'].includes(parsedUrl.protocol)) {
    return { ok: false, error: 'The deploy hook URL must use HTTP or HTTPS.' }
  }

  onLog({ line: `POST ${parsedUrl.host}/[deploy hook]`, stream: 'command' })
  try {
    const response = await fetch(parsedUrl.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trigger: 'byom-admin-bar', note: commitMessage.trim() }),
    })
    const timestamp = new Date().toISOString()
    onLog({ line: `[${timestamp}] Deploy hook returned HTTP ${response.status} ${response.statusText || ''}`.trim(), stream: response.ok ? 'stdout' : 'error' })
    if (!response.ok) {
      const responseText = (await response.text()).trim()
      return { ok: false, error: responseText ? `Deploy hook failed: ${response.status} ${responseText.slice(0, 300)}` : `Deploy hook failed with HTTP ${response.status}.` }
    }
    return { ok: true }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The deploy request failed.'
    onLog({ line: `Deploy request failed: ${message}`, stream: 'error' })
    return { ok: false, error: message }
  }
}
