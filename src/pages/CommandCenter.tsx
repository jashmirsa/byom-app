import { useCallback, useEffect, useRef, useState } from 'react'
import { Activity, ArrowUpRight, CircleAlert, CircleCheck, Cloud, Copy, FolderOpen, GitBranch, GitPullRequest, Monitor, Radio, Smartphone, Terminal, Trash2, Upload, Users, Music2, CreditCard, FileText, CalendarDays, ReceiptText, MapPinned, Save, MessageSquareWarning, PackageCheck } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { useAdmin } from '../context/AdminContext'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { WORKSPACES } from '../data/navigation'
import { supabase } from '../lib/supabase'
import { platform } from '../utils/platform'
import { getDeployHookUrl, getGitStatus, pullLatest, pushLive, saveDeployHookUrl, selectGitRepository, subscribeToGitLogs } from '../services/gitDeployService'
import { DEFAULT_APP_RELEASE, getAppRelease, type AppRelease } from '../services/appReleaseService'

const panelClass = 'rounded-3xl border border-white/10 bg-white/[0.035] p-5 shadow-xl shadow-black/10 backdrop-blur-2xl sm:p-6'
const controlClass = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-sm font-medium text-zinc-200 transition hover:border-white/20 hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-40'

const shortcuts = [
  { label: 'Users', icon: Users, path: '/admin/users', admin: true },
  { label: 'DJs / Influencers', icon: Music2, path: '/admin/users', admin: true },
  { label: 'Rate Cards', icon: CreditCard, path: '/media/rate-card' },
  { label: 'Press Kits', icon: FileText, path: '/media/press-kit' },
  { label: 'Gig Planners', icon: CalendarDays, path: '/booking/my-gigs' },
  { label: 'Invoices', icon: ReceiptText, path: '/invoices/all' },
  { label: 'Promoter Database', icon: MapPinned, path: '/booking/venues' },
]

const platformLabel = platform === 'windows-desktop'
  ? 'Windows Desktop'
  : platform === 'android-app'
    ? 'Android Tablet'
    : 'Web'

export default function CommandCenter() {
  const { settings, updateToggle } = useAdmin()
  const { switchWorkspace, currentUser } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [supabaseStatus, setSupabaseStatus] = useState<'checking' | 'connected' | 'offline'>('checking')
  const [commitMessage, setCommitMessage] = useState('')
  const [gitStatus, setGitStatus] = useState(null)
  const [isRefreshingStatus, setIsRefreshingStatus] = useState(true)
  const [busyAction, setBusyAction] = useState('')
  const [consoleLines, setConsoleLines] = useState([])
  const consoleEndRef = useRef(null)
  const [deployHookUrl, setDeployHookUrl] = useState(() => getDeployHookUrl())
  const [release, setRelease] = useState<AppRelease>(DEFAULT_APP_RELEASE)
  const [releaseNotesText, setReleaseNotesText] = useState(DEFAULT_APP_RELEASE.release_notes.join('\n'))
  const [releaseBusy, setReleaseBusy] = useState(false)
  const [feedbackItems, setFeedbackItems] = useState<any[]>([])
  const [feedbackLoading, setFeedbackLoading] = useState(true)

  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ block: 'end' })
  }, [consoleLines])

  const appendLog = useCallback((entry) => {
    const timestamp = new Date().toLocaleTimeString()
    setConsoleLines((lines) => [...lines, {
      id: `${Date.now()}-${Math.random()}`,
      text: `[${timestamp}] ${entry.line}`,
      stream: entry.stream ?? 'stdout',
    }])
  }, [])

  const refreshGitStatus = useCallback(async () => {
    setIsRefreshingStatus(true)
    try {
      setGitStatus(await getGitStatus())
    } catch (error) {
      setGitStatus({ ok: false, branch: 'Unavailable', isClean: false, files: [], error: error instanceof Error ? error.message : 'Could not read Git status.' })
    } finally {
      setIsRefreshingStatus(false)
    }
  }, [])

  const refreshFeedback = useCallback(async () => {
    const { data, error } = await supabase.from('beta_feedback').select('*').order('created_at', { ascending: false }).limit(100)
    if (error) throw error
    setFeedbackItems(data ?? [])
  }, [])

  useEffect(() => {
    let cancelled = false
    const unsubscribe = subscribeToGitLogs(appendLog)
    getGitStatus().then((status) => {
      if (!cancelled) setGitStatus(status)
    }).catch((error) => {
      if (!cancelled) setGitStatus({ ok: false, branch: 'Unavailable', isClean: false, files: [], error: error instanceof Error ? error.message : 'Could not read Git status.' })
    }).finally(() => {
      if (!cancelled) setIsRefreshingStatus(false)
    })
    supabase.from('platform_settings').select('id').limit(1).then(({ error }) => {
      if (!cancelled) setSupabaseStatus(error ? 'offline' : 'connected')
    })
    getAppRelease().then((result) => {
      if (!cancelled) { setRelease(result); setReleaseNotesText((result.release_notes ?? []).join('\n')) }
    }).catch((error) => {
      if (!cancelled) appendLog({ line: `Release settings unavailable: ${error instanceof Error ? error.message : 'Could not load release settings.'}`, stream: 'error' })
    })
    refreshFeedback().catch((error) => {
      if (!cancelled) appendLog({ line: `Feedback could not be loaded: ${error instanceof Error ? error.message : 'Access unavailable.'}`, stream: 'error' })
    }).finally(() => { if (!cancelled) setFeedbackLoading(false) })
    return () => { cancelled = true; unsubscribe() }
  }, [appendLog, refreshFeedback])

  const saveReleaseSettings = async (event) => {
    event.preventDefault()
    setReleaseBusy(true)
    const values = {
      id: 'byom', version_tag: release.version_tag.trim() || DEFAULT_APP_RELEASE.version_tag,
      windows_url: release.windows_url.trim(), android_url: release.android_url.trim(),
      windows_file_size: release.windows_file_size.trim(), android_file_size: release.android_file_size.trim(),
      release_notes: releaseNotesText.split('\n').map((note) => note.trim()).filter(Boolean),
      updated_by: currentUser?.id ?? null, updated_at: new Date().toISOString(),
    }
    const { error } = await supabase.from('app_releases').upsert(values, { onConflict: 'id' })
    setReleaseBusy(false)
    if (error) { notify(`Could not save release settings: ${error.message}`, 'error'); return }
    setRelease((current) => ({ ...current, ...values }))
    notify('App release settings saved.')
  }

  const updateFeedbackStatus = async (id: string, status: string) => {
    const { error } = await supabase.from('beta_feedback').update({ status, updated_at: new Date().toISOString() }).eq('id', id)
    if (error) { notify(`Could not update feedback: ${error.message}`, 'error'); return }
    setFeedbackItems((items) => items.map((item) => item.id === id ? { ...item, status } : item))
    notify(`Feedback marked ${status.toLowerCase()}.`)
  }

  const maintenanceMode = Boolean(settings.toggles.maintenanceMode)
  const betaAccess = Boolean(settings.toggles.betaAccess)
  const branchLabel = gitStatus?.branch ?? 'Checking…'
  const isWindows = platform === 'windows-desktop'
  const isAndroid = platform === 'android-app'

  const openShortcut = (item) => {
    switchWorkspace(item.admin ? WORKSPACES.ADMIN : WORKSPACES.PERSONAL)
    navigate(item.path)
  }

  const addTag = (tag) => setCommitMessage((current) => `${tag} ${current.replace(/^(feat|fix|ui|hotfix):\s*/i, '')}`)

  const runAction = async (name, action) => {
    if (busyAction) return
    setBusyAction(name)
    try {
      const result = await action()
      if (result?.ok) appendLog({ line: `${name} completed.`, stream: 'success' })
      else if (result?.error) appendLog({ line: result.error, stream: 'error' })
    } catch (error) {
      appendLog({ line: error instanceof Error ? error.message : `${name} failed.`, stream: 'error' })
    } finally {
      await refreshGitStatus()
      setBusyAction('')
    }
  }

  const handlePushLive = () => {
    const message = commitMessage.trim() || 'chore: live update from BYOM Command Center'
    setCommitMessage(message)
    runAction(isAndroid ? 'Trigger Deploy' : 'Push Live', () => pushLive(message, appendLog))
  }

  const handleSaveHook = () => {
    if (deployHookUrl.trim()) {
      try {
        const url = new URL(deployHookUrl.trim())
        if (!['https:', 'http:'].includes(url.protocol)) throw new Error('scheme')
      } catch {
        notify('Enter a valid HTTP or HTTPS deploy hook URL.', 'error')
        return
      }
    }
    if (!saveDeployHookUrl(deployHookUrl)) {
      notify('Could not save the deploy hook URL on this device.', 'error')
      return
    }
    setDeployHookUrl(getDeployHookUrl())
    notify('Deploy hook URL saved on this device.')
  }

  const handleSelectRepository = async () => {
    try {
      const result = await selectGitRepository()
      if (result.cancelled) return
      if (!result.ok) {
        appendLog({ line: result.error ?? 'Could not select the repository folder.', stream: 'error' })
        return
      }
      appendLog({ line: `Using local repository: ${result.repositoryRoot}`, stream: 'success' })
      await refreshGitStatus()
    } catch (error) {
      appendLog({ line: error instanceof Error ? error.message : 'Could not select the repository folder.', stream: 'error' })
    }
  }

  const handleCopyLogs = async () => {
    try {
      await navigator.clipboard.writeText(consoleLines.map((entry) => entry.text).join('\n'))
      notify('Console logs copied.')
    } catch {
      notify('Could not copy console logs.', 'error')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Native administration" title="Command Center" description="System overview and operator controls for BYOM desktop and tablet." />

      <div className="grid items-start gap-5 2xl:grid-cols-[minmax(320px,0.9fr)_minmax(480px,1.1fr)]">
        <section className={`${panelClass} space-y-5`} aria-labelledby="system-overview-title">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-medium tracking-[0.2em] text-zinc-500 uppercase">Operations</p>
              <h2 id="system-overview-title" className="mt-2 font-['Unbounded'] text-lg font-semibold text-white">System Health</h2>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-zinc-200">
              {platform === 'android-app' ? <Smartphone className="h-4 w-4 text-accent" /> : <Monitor className="h-4 w-4 text-accent" />}
              {platformLabel}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/[0.07] bg-black/20 p-4">
              <div className="flex items-center gap-2 text-xs text-zinc-400"><Cloud className="h-4 w-4" /> Supabase</div>
              <p className="mt-3 flex items-center gap-2 text-sm font-medium text-white" role="status">
                {supabaseStatus === 'connected' ? <CircleCheck className="h-4 w-4 text-emerald-400" /> : supabaseStatus === 'offline' ? <CircleAlert className="h-4 w-4 text-rose-400" /> : <Activity className="h-4 w-4 animate-pulse text-amber-300" />}
                {supabaseStatus === 'connected' ? 'Connected' : supabaseStatus === 'offline' ? 'Connection issue' : 'Checking…'}
              </p>
            </div>
            <div className="rounded-2xl border border-white/[0.07] bg-black/20 p-4">
              <div className="flex items-center gap-2 text-xs text-zinc-400"><GitBranch className="h-4 w-4" /> Repository</div>
              <p className="mt-3 text-sm font-medium text-zinc-300">{isAndroid ? 'Remote deploy' : gitStatus?.ok ? 'Repository connected' : 'Repository unavailable'}</p>
            </div>
          </div>

          <div>
            <p className="mb-3 text-[10px] font-medium tracking-[0.18em] text-zinc-500 uppercase">Live controls</p>
            <div className="space-y-2">
              <OperatorToggle label="Maintenance Mode" description="Saved operator flag; global access enforcement is not connected." checked={maintenanceMode} onChange={(value) => updateToggle('maintenanceMode', value)} />
              <OperatorToggle label="Beta Access" description="Saved operator flag for the upcoming beta access workflow." checked={betaAccess} onChange={(value) => updateToggle('betaAccess', value)} />
            </div>
          </div>

          <div>
            <p className="mb-3 text-[10px] font-medium tracking-[0.18em] text-zinc-500 uppercase">Admin backend shortcuts</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {shortcuts.map(({ label, icon: Icon, ...item }) => (
                <button key={label} type="button" onClick={() => openShortcut(item)} className={`${controlClass} justify-start`}>
                  <Icon className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} />
                  <span className="truncate">{label}</span>
                  <ArrowUpRight className="ml-auto h-3.5 w-3.5 shrink-0 text-zinc-500" />
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className={`${panelClass} flex min-h-[620px] flex-col`} aria-labelledby="deployment-title">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-medium tracking-[0.2em] text-zinc-500 uppercase">Developer tools · Phase 3</p>
              <h2 id="deployment-title" className="mt-2 font-['Unbounded'] text-lg font-semibold text-white">Live Git &amp; Deployment</h2>
            </div>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-medium tracking-wide ${busyAction ? 'border-amber-300/20 bg-amber-300/[0.06] text-amber-100' : 'border-emerald-300/20 bg-emerald-300/[0.06] text-emerald-100'}`}>
              {busyAction ? <Activity className="h-3.5 w-3.5 animate-pulse" /> : <Radio className="h-3.5 w-3.5" />} {busyAction ? 'RUNNING' : 'CONNECTED'}
            </span>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/[0.07] bg-black/20 p-4">
              <p className="text-[10px] tracking-wider text-zinc-500 uppercase">Current branch</p>
              <p className="mt-2 flex items-center gap-2 text-sm text-zinc-300"><GitBranch className="h-4 w-4 text-accent" />{isRefreshingStatus ? 'Refreshing…' : branchLabel}</p>
            </div>
            <div className="rounded-2xl border border-white/[0.07] bg-black/20 p-4">
              <p className="text-[10px] tracking-wider text-zinc-500 uppercase">Repository status</p>
              <p className="mt-2 flex items-center gap-2 text-sm text-zinc-300">
                {gitStatus?.ok && gitStatus.isClean ? <CircleCheck className="h-4 w-4 text-emerald-400" /> : gitStatus?.ok ? <CircleAlert className="h-4 w-4 text-amber-300" /> : <CircleAlert className="h-4 w-4 text-rose-400" />}
                {isAndroid ? 'Remote deploy only' : gitStatus?.ok ? (gitStatus.isClean ? 'Clean working tree' : `${gitStatus.files.length} changed file${gitStatus.files.length === 1 ? '' : 's'}`) : (gitStatus?.error ?? 'Checking repository…')}
              </p>
              {isWindows && !gitStatus?.ok && (
                <button type="button" onClick={handleSelectRepository} className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-lg border border-white/10 px-3 text-xs text-zinc-200 transition hover:bg-white/[0.06]">
                  <FolderOpen className="h-3.5 w-3.5 text-accent" />Choose local repository
                </button>
              )}
              {gitStatus?.repositoryRoot && <p className="mt-2 truncate text-[10px] text-zinc-600" title={gitStatus.repositoryRoot}>{gitStatus.repositoryRoot}</p>}
            </div>
          </div>
          {gitStatus?.files?.length > 0 && (
            <ul className="mt-3 max-h-24 space-y-1 overflow-y-auto rounded-xl border border-white/[0.06] bg-black/20 p-3 font-mono text-[10px] text-zinc-400" aria-label="Changed files">
              {gitStatus.files.map((file) => <li key={file} className="truncate">{file}</li>)}
            </ul>
          )}

          <div className="mt-5">
            <label htmlFor="command-center-commit" className="text-xs font-medium text-zinc-300">Commit message</label>
            <input id="command-center-commit" value={commitMessage} onChange={(event) => setCommitMessage(event.target.value)} placeholder="Describe the change…" className="mt-2 min-h-12 w-full rounded-xl border border-white/10 bg-black/25 px-4 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-accent/50" />
            <div className="mt-2 flex flex-wrap gap-2" aria-label="Commit message tags">
              {['feat:', 'fix:', 'ui:', 'hotfix:'].map((tag) => (
                <button key={tag} type="button" onClick={() => addTag(tag)} className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 font-mono text-xs text-zinc-300 transition hover:border-accent/40 hover:text-white">{tag}</button>
              ))}
            </div>
          </div>

          {isAndroid && (
            <div className="mt-5 rounded-2xl border border-white/[0.07] bg-black/20 p-4">
              <label htmlFor="deploy-hook-url" className="text-xs font-medium text-zinc-300">Remote deploy hook URL</label>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <input id="deploy-hook-url" type="url" value={deployHookUrl} onChange={(event) => setDeployHookUrl(event.target.value)} placeholder="https://…" className="min-h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-accent/50" />
                <button type="button" onClick={handleSaveHook} className={controlClass}><Save className="h-4 w-4" />Save URL</button>
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-zinc-500">Stored on this device. The existing VITE_DEPLOY_HOOK_URL is used as the default.</p>
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" disabled={Boolean(busyAction) || !isWindows} onClick={() => runAction('Pull Latest', pullLatest)} className={controlClass}><GitPullRequest className="h-4 w-4" />{busyAction === 'Pull Latest' ? 'Pulling…' : 'Pull Latest'}</button>
            <button type="button" disabled={Boolean(busyAction) || (!isWindows && !isAndroid)} onClick={handlePushLive} className={`${controlClass} border-accent/20 text-white`}><Upload className="h-4 w-4" />{busyAction || (isAndroid ? 'Trigger Deploy' : 'Push Live')}</button>
          </div>

          <div className="mt-6 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#070708]">
            <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.07] px-4 py-3">
              <Terminal className="h-4 w-4 text-accent" /><h3 className="text-xs font-medium text-zinc-200">Live Console Output</h3>
              <span className="ml-auto flex items-center gap-1.5 text-[10px] text-zinc-600"><span className={`h-1.5 w-1.5 rounded-full ${busyAction ? 'animate-pulse bg-amber-300' : 'bg-zinc-600'}`} />{busyAction || 'Idle'}</span>
              <button type="button" onClick={handleCopyLogs} className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-[10px] text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"><Copy className="h-3 w-3" />Copy Logs</button>
              <button type="button" onClick={() => setConsoleLines([])} className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-[10px] text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"><Trash2 className="h-3 w-3" />Clear</button>
            </div>
            <div className="min-h-40 flex-1 space-y-2 overflow-y-auto p-4 font-mono text-[11px] leading-relaxed" aria-live="polite" aria-relevant="additions text">
              {consoleLines.map((entry) => <p key={entry.id} className={entry.stream === 'error' ? 'text-rose-300' : entry.stream === 'stderr' ? 'text-amber-300' : entry.stream === 'command' ? 'text-accent' : entry.stream === 'success' ? 'text-emerald-300' : 'text-zinc-400'}>{entry.text}</p>)}
              {consoleLines.length === 0 && <p className="text-zinc-600">Console is clear.</p>}
              <div ref={consoleEndRef} />
            </div>
          </div>
        </section>
      </div>
      <section className={`${panelClass} space-y-6`} aria-labelledby="beta-release-title">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><p className="text-[10px] font-medium tracking-[0.2em] text-zinc-500 uppercase">Phase 4 · Beta program</p><h2 id="beta-release-title" className="mt-2 font-['Unbounded'] text-lg font-semibold text-white">Beta Releases &amp; Feedback</h2></div>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-zinc-300"><PackageCheck className="h-4 w-4 text-accent" />Download hub settings</span>
        </div>
        <form onSubmit={saveReleaseSettings} className="grid gap-4 md:grid-cols-2">
          <label className="block text-xs text-zinc-400">Version tag<input value={release.version_tag} onChange={(event) => setRelease({ ...release, version_tag: event.target.value })} placeholder="v1.0.0-beta" className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-black/25 px-3 text-sm text-white outline-none focus:border-accent/50" /></label>
          <label className="block text-xs text-zinc-400">Windows installer URL<input type="url" value={release.windows_url} onChange={(event) => setRelease({ ...release, windows_url: event.target.value })} placeholder="https://…/BYOM-Setup.exe" className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-black/25 px-3 text-sm text-white outline-none focus:border-accent/50" /></label>
          <label className="block text-xs text-zinc-400">Android APK URL<input type="url" value={release.android_url} onChange={(event) => setRelease({ ...release, android_url: event.target.value })} placeholder="https://…/BYOM.apk" className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-black/25 px-3 text-sm text-white outline-none focus:border-accent/50" /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs text-zinc-400">Windows file size<input value={release.windows_file_size} onChange={(event) => setRelease({ ...release, windows_file_size: event.target.value })} placeholder="e.g. 85 MB" className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-black/25 px-3 text-sm text-white outline-none focus:border-accent/50" /></label>
            <label className="block text-xs text-zinc-400">Android file size<input value={release.android_file_size} onChange={(event) => setRelease({ ...release, android_file_size: event.target.value })} placeholder="e.g. 42 MB" className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-black/25 px-3 text-sm text-white outline-none focus:border-accent/50" /></label>
          </div>
          <label className="block text-xs text-zinc-400 md:col-span-2">Changelog notes <span className="text-zinc-600">(one note per line)</span><textarea rows={4} value={releaseNotesText} onChange={(event) => setReleaseNotesText(event.target.value)} placeholder="Stability improvements\nNew tablet layout" className="mt-2 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-3 text-sm text-white outline-none focus:border-accent/50" /></label>
          <div className="md:col-span-2"><button type="submit" disabled={releaseBusy} className={controlClass}><Save className="h-4 w-4" />{releaseBusy ? 'Saving…' : 'Save Download Hub Release'}</button></div>
        </form>
        <div className="border-t border-white/[0.08] pt-5">
          <div className="flex items-center gap-2"><MessageSquareWarning className="h-4 w-4 text-accent" /><h3 className="font-['Unbounded'] text-sm font-medium text-white">Beta Feedback &amp; Bug Reports</h3><span className="ml-auto rounded-full border border-white/10 px-2.5 py-1 text-[10px] text-zinc-400">{feedbackItems.length}</span></div>
          {feedbackLoading ? <p className="mt-4 text-sm text-zinc-500">Loading feedback…</p> : feedbackItems.length === 0 ? <p className="mt-4 rounded-xl border border-white/[0.07] bg-black/20 p-4 text-sm text-zinc-500">No feedback submissions yet.</p> : <div className="mt-4 max-h-[520px] space-y-3 overflow-y-auto pr-1">
            {feedbackItems.map((item) => <article key={item.id} className="rounded-2xl border border-white/[0.07] bg-black/20 p-4">
              <div className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-accent/20 bg-accent/[0.07] px-2.5 py-1 text-[10px] text-zinc-200">{item.category}</span><span className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] text-zinc-400">{item.platform}</span><span className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] text-zinc-400">{item.app_version}</span><time className="ml-auto text-[10px] text-zinc-600">{new Date(item.created_at).toLocaleString()}</time></div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-200">{item.message}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3"><p className="text-xs text-zinc-500">{item.user_email}</p><label className="flex items-center gap-2 text-xs text-zinc-500">Status<select value={item.status} onChange={(event) => updateFeedbackStatus(item.id, event.target.value)} className="min-h-9 rounded-lg border border-white/10 bg-[#111113] px-2 text-xs text-white outline-none focus:border-accent/50"><option>New</option><option>In Progress</option><option>Resolved</option></select></label></div>
            </article>)}
          </div>}
        </div>
      </section>
      <p className="sr-only" aria-live="polite">{branchLabel}</p>
    </div>
  )
}

function OperatorToggle({ label, description, checked, onChange }) {
  const { notify } = useToast()
  const handleChange = async () => {
    await onChange(!checked)
    notify(`${label} flag ${checked ? 'disabled' : 'enabled'}`)
  }

  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-black/20 p-4">
      <div className="min-w-0">
        <p className="text-sm font-medium text-white">{label}</p>
        <p className="mt-1 text-xs leading-relaxed text-zinc-500">{description}</p>
      </div>
      <button type="button" role="switch" aria-label={label} aria-checked={checked} onClick={handleChange} className={`relative h-6 w-11 shrink-0 rounded-full border transition ${checked ? 'border-accent/50 bg-accent/30' : 'border-white/15 bg-white/5'}`}>
        <span className={`absolute top-1 h-3.5 w-3.5 rounded-full bg-white transition ${checked ? 'left-[22px]' : 'left-1'}`} />
      </button>
    </div>
  )
}
