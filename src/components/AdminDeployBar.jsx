import { useState } from 'react'
import { ArrowUpRight, GitBranch } from 'lucide-react'
import BrandLogo from './BrandLogo'
import { getDeployHookUrl } from '../services/gitDeployService'

const statusLabels = {
  ready: 'LIVE READY',
  deploying: 'DEPLOYING…',
  deployed: 'DEPLOYED OK',
  error: 'DEPLOY ERR',
  missing: 'SET HOOK URL',
}

export default function AdminDeployBar() {
  const [note, setNote] = useState('')
  const deployHookUrl = getDeployHookUrl()
  const [status, setStatus] = useState(() => (getDeployHookUrl() ? 'ready' : 'missing'))
  const [errorMessage, setErrorMessage] = useState('')
  const [collapsed, setCollapsed] = useState(false)

  const deploy = async (event) => {
    event.preventDefault()
    if (!deployHookUrl || status === 'deploying') return

    setStatus('deploying')
    setErrorMessage('')
    try {
      const response = await fetch(deployHookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trigger: 'byom-admin-bar', note: note.trim() }),
      })
      if (!response.ok) throw new Error(`Deploy hook returned ${response.status}`)
      setStatus('deployed')
    } catch (error) {
      setStatus('error')
      setErrorMessage(error instanceof Error ? error.message : 'The deploy request failed.')
    }
  }

  const statusStyle = {
    ready: 'border-emerald-400/20 bg-emerald-400/[0.08] text-emerald-200',
    deploying: 'border-amber-300/20 bg-amber-300/[0.08] text-amber-100',
    deployed: 'border-emerald-300/25 bg-emerald-300/[0.12] text-emerald-100',
    error: 'border-red-300/25 bg-red-300/[0.08] text-red-200',
    missing: 'border-white/15 bg-white/[0.05] text-zinc-300',
  }[status]

  return (
    <section className="mb-6 w-full rounded-2xl border border-white/15 bg-[#0f131c]/80 px-4 py-2.5 shadow-lg shadow-black/20 backdrop-blur-xl">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <BrandLogo height={28} className="shrink-0" />
          <span className="font-display text-xs font-semibold tracking-wide text-white">B.Y.O.M</span>
          <span className="hidden text-xs text-zinc-500 sm:inline">byom.co.za</span>
          <span className="hidden items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] text-zinc-300 sm:inline-flex"><GitBranch className="h-3 w-3" />main</span>
          <span className="flex items-center gap-1.5 text-[10px] font-medium tracking-wide text-emerald-200"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400 motion-reduce:animate-none" />LIVE</span>
        </div>

        {!collapsed && (
          <form onSubmit={deploy} className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2 lg:px-4">
            <label htmlFor="admin-deploy-note" className="sr-only">Deploy note</label>
            <input
              id="admin-deploy-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              disabled={status === 'deploying'}
              placeholder="Deploy note (optional)"
              className="h-9 min-w-36 flex-1 rounded-lg border border-white/10 bg-black/30 px-3 text-xs text-white outline-none transition placeholder:text-zinc-500 focus:border-white/25 disabled:opacity-50 sm:max-w-xs"
            />
            <button
              type="submit"
              disabled={!deployHookUrl || status === 'deploying'}
              className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-white px-3.5 text-[10px] font-semibold tracking-wide text-zinc-950 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {status === 'deploying' ? 'DEPLOYING…' : 'PUSH LIVE'}
            </button>
          </form>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <span role="status" title={errorMessage || undefined} className={`rounded-full border px-2.5 py-1.5 text-[9px] font-semibold tracking-[0.1em] ${statusStyle}`}>
            {statusLabels[status]}
          </span>
          <a href="https://byom.co.za" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-[10px] font-medium text-zinc-300 transition hover:bg-white/[0.06] hover:text-white">
            LIVE <ArrowUpRight className="h-3 w-3" />
          </a>
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? 'Expand deploy bar' : 'Collapse deploy bar'}
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand deploy bar' : 'Collapse deploy bar'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
          >
            <span aria-hidden="true" className="text-base leading-none">{collapsed ? '+' : '—'}</span>
          </button>
        </div>
      </div>
      {collapsed && errorMessage && <span className="sr-only">{errorMessage}</span>}
    </section>
  )
}
