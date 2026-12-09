import { useEffect, useState } from 'react'
import { Activity, ArrowUpRight, CircleAlert, CircleCheck, Cloud, GitBranch, GitCommitHorizontal, GitPullRequest, Monitor, Radio, Smartphone, Terminal, Upload, Users, Music2, CreditCard, FileText, CalendarDays, ReceiptText, MapPinned } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { useAdmin } from '../context/AdminContext'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { WORKSPACES } from '../data/navigation'
import { supabase } from '../lib/supabase'
import { platform } from '../utils/platform'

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
  const { switchWorkspace } = useAuth()
  const navigate = useNavigate()
  const [supabaseStatus, setSupabaseStatus] = useState<'checking' | 'connected' | 'offline'>('checking')
  const [commitMessage, setCommitMessage] = useState('')
  const [consoleLines, setConsoleLines] = useState<string[]>([
    '[system] Live execution will be connected in Phase 3.',
    '[system] Git and deployment actions are currently disabled.',
  ])

  useEffect(() => {
    let cancelled = false
    supabase.from('platform_settings').select('id').limit(1).then(({ error }) => {
      if (!cancelled) setSupabaseStatus(error ? 'offline' : 'connected')
    })
    return () => { cancelled = true }
  }, [])

  const branchLabel = 'Not connected'
  const maintenanceMode = Boolean(settings.toggles.maintenanceMode)
  const betaAccess = Boolean(settings.toggles.betaAccess)

  const openShortcut = (item) => {
    switchWorkspace(item.admin ? WORKSPACES.ADMIN : WORKSPACES.PERSONAL)
    navigate(item.path)
  }

  const addTag = (tag) => setCommitMessage((current) => `${tag} ${current.replace(/^(feat|fix|ui|hotfix):\s*/i, '')}`)
  const logPlaceholder = (action) => setConsoleLines((lines) => [...lines, `[phase 3] ${action} is not connected yet.`])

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
              <p className="mt-3 text-sm font-medium text-zinc-300">Git integration · Phase 3</p>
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
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/20 bg-amber-300/[0.06] px-3 py-1.5 text-[10px] font-medium tracking-wide text-amber-100">
              <Radio className="h-3.5 w-3.5" /> PLACEHOLDER
            </span>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/[0.07] bg-black/20 p-4">
              <p className="text-[10px] tracking-wider text-zinc-500 uppercase">Current branch</p>
              <p className="mt-2 flex items-center gap-2 text-sm text-zinc-300"><GitBranch className="h-4 w-4 text-accent" />{branchLabel}</p>
            </div>
            <div className="rounded-2xl border border-white/[0.07] bg-black/20 p-4">
              <p className="text-[10px] tracking-wider text-zinc-500 uppercase">Repository status</p>
              <p className="mt-2 flex items-center gap-2 text-sm text-zinc-300"><CircleAlert className="h-4 w-4 text-amber-300" />Not connected</p>
            </div>
          </div>

          <div className="mt-5">
            <label htmlFor="command-center-commit" className="text-xs font-medium text-zinc-300">Commit message</label>
            <input id="command-center-commit" value={commitMessage} onChange={(event) => setCommitMessage(event.target.value)} placeholder="Describe the change…" className="mt-2 min-h-12 w-full rounded-xl border border-white/10 bg-black/25 px-4 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-accent/50" />
            <div className="mt-2 flex flex-wrap gap-2" aria-label="Commit message tags">
              {['feat:', 'fix:', 'ui:', 'hotfix:'].map((tag) => (
                <button key={tag} type="button" onClick={() => addTag(tag)} className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 font-mono text-xs text-zinc-300 transition hover:border-accent/40 hover:text-white">{tag}</button>
              ))}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" disabled onClick={() => logPlaceholder('Pull Latest')} className={controlClass}><GitPullRequest className="h-4 w-4" />Pull Latest</button>
            <button type="button" disabled={!commitMessage.trim()} onClick={() => logPlaceholder('Stage & Commit')} className={controlClass}><GitCommitHorizontal className="h-4 w-4" />Stage &amp; Commit</button>
            <button type="button" disabled onClick={() => logPlaceholder('Push Live')} className={`${controlClass} border-accent/20 text-white`}><Upload className="h-4 w-4" />Push Live</button>
          </div>

          <div className="mt-6 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#070708]">
            <div className="flex items-center gap-2 border-b border-white/[0.07] px-4 py-3"><Terminal className="h-4 w-4 text-accent" /><h3 className="text-xs font-medium text-zinc-200">Live Console Output</h3><span className="ml-auto flex items-center gap-1.5 text-[10px] text-zinc-600"><span className="h-1.5 w-1.5 rounded-full bg-zinc-600" />Idle</span></div>
            <div className="min-h-40 flex-1 space-y-2 overflow-y-auto p-4 font-mono text-[11px] leading-relaxed text-zinc-500" aria-live="polite">
              {consoleLines.map((line, index) => <p key={`${index}-${line}`}>{line}</p>)}
            </div>
          </div>
        </section>
      </div>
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
