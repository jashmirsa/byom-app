import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Copy, Lock, Plus, RotateCw, ShieldCheck, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAccount } from '../../context/AccountContext'
import { useAdmin } from '../../context/AdminContext'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { WORKSPACES } from '../../data/navigation'
import { isMobileApp } from '../../utils/platform'

const PUBLIC_SITE = 'https://byom.co.za'
const NATIVE_VIEW = typeof window !== 'undefined' && Boolean(window.byomSocial)
// Sites that refuse to render inside a frame. Web and Android cannot embed these.
const FRAME_BLOCKED_HOSTS = ['instagram.com', 'tiktok.com', 'youtube.com', 'x.com', 'twitter.com']

const DEFAULT_TABS = [
  { id: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/' },
  { id: 'tiktok', label: 'TikTok', url: 'https://www.tiktok.com/' },
  { id: 'youtube', label: 'YouTube Studio', url: 'https://studio.youtube.com/' },
  { id: 'x', label: 'X', url: 'https://x.com/' },
]

const TOOL_BUTTON = 'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/60 transition hover:bg-white/[0.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-40'
const ADDRESS_INPUT = 'min-w-0 flex-1 bg-transparent text-xs text-white placeholder:text-zinc-600 focus:outline-none'

// Accepts a bare domain as well as a full link. Only http(s) survives.
function toWebUrl(raw) {
  const value = String(raw ?? '').trim()
  if (!value) return null
  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`
  try {
    const url = new URL(candidate)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null
  } catch {
    return null
  }
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

function isFrameBlocked(url) {
  const host = hostOf(url)
  return FRAME_BLOCKED_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`))
}

function EmbedNotice({ label, showGetApp }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-y-auto p-6">
      <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-white/[0.06] p-6 text-center shadow-2xl backdrop-blur-xl">
        <p className="font-['Unbounded'] text-sm font-medium text-white">{label} runs inside the BYOM apps</p>
        <p className="mt-2 text-xs leading-relaxed text-zinc-400">
          {showGetApp
            ? `${label} does not allow embedding in web browsers. Embedded sign-in works inside the BYOM Desktop App and Android App.`
            : `Embedded ${label} sign-in is not available in this Android build yet.`}
        </p>
        {showGetApp && (
          <Link to="/download" className="mt-4 inline-flex items-center rounded-xl bg-white px-4 py-2 text-xs font-medium text-zinc-950 transition hover:bg-zinc-200">
            Get the App
          </Link>
        )}
      </div>
    </div>
  )
}

export default function SocialHub() {
  const { brandKit } = useAccount()
  const { adminCard } = useAdmin()
  const { activeWorkspace } = useAuth()
  const { notify } = useToast()

  const [tabs, setTabs] = useState(DEFAULT_TABS)
  const [activeId, setActiveId] = useState(DEFAULT_TABS[0].id)
  const [address, setAddress] = useState(DEFAULT_TABS[0].url)
  const [addressError, setAddressError] = useState('')
  const [customOpen, setCustomOpen] = useState(false)
  const [customDraft, setCustomDraft] = useState('')
  const [customError, setCustomError] = useState('')
  const [navState, setNavState] = useState({ url: '', canGoBack: false, canGoForward: false })
  const [viewError, setViewError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const slotRef = useRef(null)
  const activeIdRef = useRef(activeId)
  const viewUrlRef = useRef('')

  const activeTab = tabs.find((tab) => tab.id === activeId) ?? tabs[0]
  const activeUrl = activeTab.url
  const frameBlocked = !NATIVE_VIEW && isFrameBlocked(activeUrl)

  const isAdminWorkspace = activeWorkspace === WORKSPACES.ADMIN
  const cardSlug = isAdminWorkspace ? adminCard?.slug : brandKit?.username
  const cardLink = cardSlug ? `${PUBLIC_SITE}/card/${cardSlug}` : ''

  useEffect(() => {
    activeIdRef.current = activeId
    viewUrlRef.current = activeUrl
    setAddress(activeUrl)
  }, [activeId, activeUrl])

  // Native: the WebContentsView is a sibling of the page, so it is shown, moved and hidden explicitly.
  // Mounting the default tab here means Instagram opens as soon as Social Hub does.
  useEffect(() => {
    if (!NATIVE_VIEW) return
    setViewError('')
    window.byomSocial.openUrl(activeUrl).then((result) => {
      if (!result?.ok) setViewError(result?.error || 'This page could not be opened.')
    })
  }, [activeUrl])

  useEffect(() => {
    if (!NATIVE_VIEW) return undefined
    const unsubscribe = window.byomSocial.onNavigated((state) => {
      if (!state?.url) return
      setNavState(state)
      setTabs((previous) => previous.map((tab) => (
        tab.id === activeIdRef.current && tab.url !== state.url ? { ...tab, url: state.url } : tab
      )))
    })
    return () => {
      unsubscribe()
      window.byomSocial.hide()
    }
  }, [])

  useEffect(() => {
    if (!NATIVE_VIEW || !slotRef.current) return undefined
    const slot = slotRef.current
    const sync = () => {
      const rect = slot.getBoundingClientRect()
      window.byomSocial.updateBounds({ x: rect.left, y: rect.top, width: rect.width, height: rect.height })
    }
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(slot)
    window.addEventListener('resize', sync)
    window.addEventListener('scroll', sync, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', sync)
      window.removeEventListener('scroll', sync, true)
    }
  }, [])

  // Dialogs, drawers and the mobile menu render beneath the native view, so the view is hidden while one is open.
  useEffect(() => {
    if (!NATIVE_VIEW) return undefined
    let covered = false
    const observer = new MutationObserver(() => {
      const overlayOpen = Boolean(document.querySelector('[role="dialog"], [aria-modal="true"]')) || document.body.style.overflow === 'hidden'
      if (overlayOpen === covered) return
      covered = overlayOpen
      if (overlayOpen) window.byomSocial.hide()
      else if (viewUrlRef.current) window.byomSocial.openUrl(viewUrlRef.current)
    })
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'role', 'aria-modal'] })
    return () => observer.disconnect()
  }, [])

  const selectTab = (id) => {
    setActiveId(id)
    setAddressError('')
    setViewError('')
  }

  const reloadPage = () => {
    if (NATIVE_VIEW) window.byomSocial.reload()
    else setReloadKey((key) => key + 1)
  }

  const submitAddress = (event) => {
    event.preventDefault()
    const url = toWebUrl(address)
    if (!url) {
      setAddressError('Enter a valid http or https link.')
      return
    }
    setAddressError('')
    if (url === activeUrl) {
      reloadPage()
      return
    }
    setTabs((previous) => previous.map((tab) => (tab.id === activeId ? { ...tab, url } : tab)))
  }

  const submitCustomTab = (event) => {
    event.preventDefault()
    const url = toWebUrl(customDraft)
    if (!url) {
      setCustomError('Enter a valid http or https link.')
      return
    }
    const id = `custom-${Date.now()}`
    setTabs((previous) => [...previous, { id, label: hostOf(url) || 'Custom', url, custom: true }])
    setActiveId(id)
    setCustomDraft('')
    setCustomError('')
    setCustomOpen(false)
  }

  const closeTab = (id) => {
    if (tabs.length <= 1) return
    const remaining = tabs.filter((tab) => tab.id !== id)
    setTabs(remaining)
    if (activeId === id) setActiveId(remaining[0].id)
  }

  const copyCardLink = async () => {
    if (!cardLink) return notify('Your talent card link is not ready yet.', 'error')
    try {
      await navigator.clipboard.writeText(cardLink)
      notify('Talent card link copied.')
    } catch {
      notify(`Could not copy. Your card link is ${cardLink}`, 'error')
    }
  }

  const nativeReady = NATIVE_VIEW && Boolean(navState.url)

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <header className="flex flex-col gap-1">
        <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-zinc-500">Networking</p>
        <h1 className="font-['Unbounded'] text-xl font-semibold text-white sm:text-2xl">Social Hub</h1>
        <p className="text-sm text-zinc-400">Post and manage your platforms without leaving BYOM.</p>
      </header>

      <div className="flex h-[calc(100vh-13rem)] min-h-[560px] min-w-0 flex-col rounded-2xl border border-white/10 bg-[#0d0d10] shadow-2xl">
        <div className="flex min-w-0 items-end gap-2 border-b border-white/10 px-3 pt-2.5">
          <div className="flex shrink-0 items-center gap-2 pb-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white/80">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              BYOM Browser
            </span>
          </div>
          <div role="tablist" aria-label="Browser tabs" className="flex min-w-0 flex-1 items-end gap-1 overflow-x-auto">
            {tabs.map((tab) => {
              const active = tab.id === activeId
              return (
                <div
                  key={tab.id}
                  className={`flex shrink-0 items-center gap-1 rounded-t-xl border border-b-0 px-3 py-2 text-xs transition ${active ? 'border-white/10 bg-[#111114] text-white' : 'border-transparent text-white/55 hover:text-white'}`}
                >
                  <button type="button" role="tab" aria-selected={active} onClick={() => selectTab(tab.id)} className="whitespace-nowrap">
                    {tab.label}
                  </button>
                  {tab.custom && tabs.length > 1 && (
                    <button type="button" aria-label={`Close ${tab.label}`} onClick={() => closeTab(tab.id)} className="rounded p-0.5 text-white/50 hover:bg-white/10 hover:text-white">
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )
            })}
            <button
              type="button"
              aria-label="Open custom URL tab"
              aria-expanded={customOpen}
              onClick={() => setCustomOpen((open) => !open)}
              className="mb-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white/60 transition hover:bg-white/[0.06] hover:text-white"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        {customOpen && (
          <form onSubmit={submitCustomTab} className="flex min-w-0 flex-wrap items-center gap-2 border-b border-white/10 bg-[#111114] px-3 py-2">
            <input
              type="text"
              value={customDraft}
              onChange={(event) => setCustomDraft(event.target.value)}
              placeholder="https://example.com"
              aria-label="Custom URL"
              className="min-w-[12rem] flex-1 rounded-lg border border-white/[0.08] bg-black/30 px-3 py-1.5 text-xs text-white placeholder:text-zinc-600 focus:border-white/20 focus:outline-none"
            />
            <button type="submit" className="rounded-lg border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/[0.1]">
              Open tab
            </button>
            {customError && <span className="basis-full text-xs text-rose-300">{customError}</span>}
          </form>
        )}

        <div className="flex min-w-0 flex-wrap items-center gap-2 border-b border-white/10 bg-[#0d0d10] px-3 py-2">
          <div className="flex shrink-0 items-center">
            <button type="button" aria-label="Back" className={TOOL_BUTTON} disabled={NATIVE_VIEW ? !navState.canGoBack : true} onClick={() => window.byomSocial?.goBack()}>
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button type="button" aria-label="Forward" className={TOOL_BUTTON} disabled={NATIVE_VIEW ? !navState.canGoForward : true} onClick={() => window.byomSocial?.goForward()}>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button type="button" aria-label="Reload" className={TOOL_BUTTON} disabled={NATIVE_VIEW && !nativeReady} onClick={reloadPage}>
              <RotateCw className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={submitAddress} className="flex min-w-[10rem] flex-1 items-center gap-2 rounded-full border border-white/[0.08] bg-black/30 px-3 py-1.5 focus-within:border-white/20">
            <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-300/80" aria-hidden="true" />
            <input
              type="text"
              inputMode="url"
              spellCheck={false}
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              aria-label="Address"
              className={ADDRESS_INPUT}
            />
          </form>

          <button
            type="button"
            onClick={copyCardLink}
            disabled={!cardLink}
            aria-label="Copy Talent Card"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/[0.1] disabled:opacity-40"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy Talent Card</span>
          </button>
        </div>

        {(addressError || viewError) && (
          <p className="border-b border-white/10 bg-rose-500/5 px-3 py-1.5 text-xs text-rose-300">{addressError || viewError}</p>
        )}

        <div className="relative min-h-[560px] flex-1 bg-[#09090b]">
          {NATIVE_VIEW ? (
            <div ref={slotRef} className="absolute inset-0" />
          ) : frameBlocked ? (
            <EmbedNotice label={activeTab.label} showGetApp={!isMobileApp} />
          ) : (
            <iframe
              key={`${activeId}-${reloadKey}`}
              src={activeUrl}
              title={activeTab.label}
              referrerPolicy="strict-origin-when-cross-origin"
              className="absolute inset-0 h-full w-full border-0 bg-white"
            />
          )}
        </div>
      </div>
    </div>
  )
}
