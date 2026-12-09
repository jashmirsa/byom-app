import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import {
  ArrowDownRight, ArrowRight, BadgeCheck, CalendarDays, Camera, Download,
  CircleDollarSign, Compass, Mic2, Music2, Network, X,
} from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import { useAdmin } from '../context/AdminContext'
import { useAuth } from '../context/AuthContext'
import { DEFAULT_PATH } from '../data/navigation'
import { BUTTON_PRIMARY, FIELD_INPUT } from '../lib/classes'

const features = [
  { icon: BadgeCheck, title: 'Live Talent Card', text: 'A shareable profile with your bio, links, press media and a direct route for people to discover BYOM.' },
  { icon: CalendarDays, title: 'Booking Planner', text: 'Keep confirmed gigs, venues, dates and schedules together, ready to check at a glance.' },
  { icon: CircleDollarSign, title: 'Invoices & Revenue', text: 'Track paid, pending and expected income in ZAR and USD, with invoices that look professional.' },
  { icon: Camera, title: 'Media Kit & Press', text: 'Give promoters quick access to high-resolution photos, your press kit and artist information.' },
  { icon: Network, title: 'Networking & Social Pool', text: 'Find venues, brands and people across the music and creator community.' },
]

const inputClass = `${FIELD_INPUT} !bg-[#0b0b0e]`

function AuthDialog({ initialMode, onClose }) {
  const { login, signUp, requestPasswordReset } = useAuth()
  const { settings } = useAdmin()
  const navigate = useNavigate()
  const [mode, setMode] = useState(initialMode)
  const [form, setForm] = useState({ name: '', username: '', accountType: 'dj', email: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [resetBusy, setResetBusy] = useState(false)

  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const change = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))
  const submit = async (event) => {
    event.preventDefault()
    if (mode === 'signup' && form.password !== form.confirm) {
      setError('Passwords do not match.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (mode === 'signin') {
        const result = await login(form.email.trim(), form.password)
        if (!result.ok) setError(result.error)
        else navigate(DEFAULT_PATH, { replace: true })
      } else {
        const result = await signUp({
          displayName: form.name.trim(), username: form.username.trim(), email: form.email.trim(),
          password: form.password, accountType: form.accountType,
        })
        if (!result.ok) setError(result.error)
        else if (result.needsConfirmation) setNotice('Check your email to confirm your account, then sign in.')
        else navigate(DEFAULT_PATH, { replace: true })
      }
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  const sendReset = async () => {
    setResetBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await requestPasswordReset(form.email)
      if (!result.ok) setError(result.error)
      else setNotice('If an account uses this email, a password reset link is on its way.')
    } catch {
      setError('We could not send a reset link. Please try again.')
    } finally {
      setResetBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-md" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section role="dialog" aria-modal="true" aria-labelledby="auth-title" className="relative my-auto w-full max-w-md rounded-3xl border border-white/10 bg-[#111113] p-6 shadow-2xl shadow-black/80 sm:p-8">
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 rounded-full border border-white/10 p-2 text-zinc-400 hover:bg-white/5 hover:text-white"><X className="h-4 w-4" /></button>
        <BrandLogo height={35} />
        <div className="mt-6 grid grid-cols-2 rounded-xl border border-white/10 bg-black/30 p-1">
          {[['signin', 'Sign In'], ['signup', 'Create Account']].map(([value, label]) => <button key={value} type="button" onClick={() => { setMode(value); setError(''); setNotice('') }} className={`rounded-lg px-3 py-2 text-sm transition ${mode === value ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'}`}>{label}</button>)}
        </div>
        <h2 id="auth-title" className="mt-6 font-display text-lg font-semibold text-white">{mode === 'signin' ? 'Welcome back' : 'Create your BYOM account'}</h2>
        <p className="mt-2 text-sm text-zinc-400">{mode === 'signin' ? 'Sign in to your artist and creator hub.' : 'Start managing your creative work in one place.'}</p>
        {!settings.toggles.allowSignups && mode === 'signup' ? <p className="mt-6 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-zinc-300">Sign-ups are currently closed. Contact {settings.supportEmail} to request access.</p> : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === 'signup' && <>
              <label className="block text-xs text-zinc-400">Full / stage name<input required autoComplete="name" value={form.name} onChange={change('name')} className={`${inputClass} mt-1.5`} /></label>
              <label className="block text-xs text-zinc-400">Username<input autoComplete="username" value={form.username} onChange={change('username')} placeholder="Defaults to your name" className={`${inputClass} mt-1.5`} /></label>
              <label className="block text-xs text-zinc-400">Account type<select value={form.accountType} onChange={change('accountType')} className={`${inputClass} mt-1.5`}><option value="dj">Artist / DJ</option><option value="influencer">Influencer / Creator</option></select></label>
            </>}
            <label className="block text-xs text-zinc-400">Email<input required type="email" autoComplete="email" value={form.email} onChange={change('email')} className={`${inputClass} mt-1.5`} /></label>
            <label className="block text-xs text-zinc-400">Password<input required type="password" minLength={6} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={form.password} onChange={change('password')} className={`${inputClass} mt-1.5`} /></label>
            {mode === 'signin' && <div className="-mt-2 flex justify-end"><button type="button" disabled={resetBusy} onClick={sendReset} className="text-xs text-zinc-400 underline-offset-4 hover:text-white hover:underline">{resetBusy ? 'Sending reset link…' : 'Forgot password?'}</button></div>}
            {mode === 'signup' && <label className="block text-xs text-zinc-400">Confirm password<input required type="password" autoComplete="new-password" value={form.confirm} onChange={change('confirm')} className={`${inputClass} mt-1.5`} /></label>}
            {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
            {notice && <p role="status" className="text-sm text-zinc-200">{notice}</p>}
            <button type="submit" disabled={busy} className={`${BUTTON_PRIMARY} w-full`}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign In' : 'Create Account'}</button>
          </form>
        )}
      </section>
    </div>
  )
}

function DashboardPreview() {
  return <div className="relative mx-auto w-full max-w-xl animate-float md:ml-auto">
    <div className="absolute -inset-12 rounded-full bg-white/[0.045] blur-3xl" />
    <div className="relative rotate-[-2deg] rounded-[1.75rem] border border-white/10 bg-[#111113]/95 p-4 shadow-2xl shadow-black/60 transition duration-500 hover:rotate-0 sm:p-5">
      <div className="flex items-center justify-between border-b border-white/10 pb-4"><div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-white" /><span className="text-xs font-medium text-zinc-300">Your dashboard</span></div><span className="text-[10px] uppercase tracking-widest text-zinc-500">Overview</span></div>
      <div className="mt-4 grid grid-cols-[1.25fr_0.75fr] gap-3">
        <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4"><p className="text-[10px] uppercase tracking-widest text-zinc-500">Upcoming gig</p><div className="mt-4 flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5"><Music2 className="h-4 w-4 text-white" /></div><div><p className="text-sm font-medium text-white">Saturday Night Live</p><p className="mt-1 text-[11px] text-zinc-500">Cape Town · 14 Nov</p></div></div><div className="mt-4 h-1 rounded-full bg-white/10"><div className="h-1 w-2/3 rounded-full bg-white/60" /></div></div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4"><p className="text-[10px] uppercase tracking-widest text-zinc-500">Revenue</p><p className="mt-4 font-display text-xl font-semibold text-white">R 24,800</p><p className="mt-1 text-[11px] text-zinc-500">ZAR · this month</p><div className="mt-4 flex h-6 items-end gap-1">{[35, 55, 40, 75, 58, 95, 70].map((height, index) => <span key={index} style={{ height: `${height}%` }} className="flex-1 rounded-sm bg-white/30" />)}</div></div>
      </div>
      <div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.035] p-3"><div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black"><Mic2 className="h-4 w-4 text-white" /></div><div className="min-w-0 flex-1"><p className="text-[10px] uppercase tracking-widest text-zinc-500">Live talent card</p><p className="mt-1 truncate text-sm font-medium text-white">Your work, ready to share</p></div><Link to="/card/byom" aria-label="Explore the official BYOM card" className="rounded-full border border-white/15 p-2 text-zinc-300 hover:bg-white/10"><ArrowRight className="h-4 w-4" /></Link></div>
    </div>
    <div className="absolute -bottom-7 -left-3 hidden w-56 rotate-[4deg] rounded-2xl border border-white/10 bg-[#18181b]/95 p-3 shadow-xl sm:block"><div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10"><Compass className="h-4 w-4 text-white" /></span><div><p className="text-[10px] text-zinc-500">Official profile</p><p className="text-xs font-medium text-white">What is BYOM?</p></div></div></div>
  </div>
}

export default function LandingPage() {
  const { currentUser } = useAuth()
  const [authMode, setAuthMode] = useState(null)
  if (currentUser) return <Navigate to={DEFAULT_PATH} replace />
  const openAuth = (mode = 'signup') => setAuthMode(mode)

  return <main className="min-h-screen overflow-hidden bg-[#09090b] text-white">
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#09090B]/70 backdrop-blur-xl">
      <nav aria-label="Main navigation" className="flex h-16 items-center justify-between gap-5 px-6 lg:px-10">
        <Link to="/" aria-label="BYOM home" className="flex shrink-0 items-center gap-3">
          <BrandLogo height={34} />
          <span className="font-display text-xs font-semibold tracking-wide text-white sm:text-sm">B.Y.O.M</span>
        </Link>
        <div className="hidden items-center gap-8 text-xs text-zinc-400 md:flex"><a href="#features" className="transition hover:text-white">Features</a><a href="#talent-card" className="transition hover:text-white">Talent Card</a><a href="#how-it-works" className="transition hover:text-white">How It Works</a><Link to="/download" className="inline-flex items-center gap-1.5 transition hover:text-white"><Download className="h-3.5 w-3.5" />Get the App</Link></div>
        <div className="flex shrink-0 items-center gap-2"><Link to="/download" aria-label="Get the App" className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-2 text-xs text-zinc-300 transition hover:bg-white/5 hover:text-white sm:px-4"><Download className="h-3.5 w-3.5" /><span className="hidden sm:inline">Get the App</span></Link><button type="button" onClick={() => openAuth('signin')} className="rounded-full px-3 py-2 text-xs text-zinc-300 transition hover:bg-white/5 hover:text-white sm:px-4">Sign In</button><button type="button" onClick={() => openAuth('signup')} className="rounded-full bg-white px-3.5 py-2.5 text-xs font-semibold text-black transition hover:bg-zinc-200 sm:px-5">Create Account</button></div>
      </nav>
    </header>

    <section className="landing-grid relative isolate border-b border-white/[0.06]">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_20%_20%,rgba(255,255,255,0.07),transparent_36%),radial-gradient(ellipse_at_85%_50%,rgba(255,255,255,0.045),transparent_34%)]" />
      <div className="mx-auto grid min-h-[680px] max-w-7xl items-center gap-14 px-4 py-20 sm:px-6 md:py-28 lg:grid-cols-[0.95fr_1.05fr] lg:px-8">
        <div className="animate-fade-up">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px] font-medium tracking-[0.2em] text-zinc-300"><span className="h-1.5 w-1.5 rounded-full bg-white" /> ARTIST &amp; CREATOR HUB</span>
          <h1 className="mt-7 max-w-2xl font-display text-4xl leading-[1.18] font-semibold tracking-tight text-white sm:text-5xl lg:text-6xl">Be Your Own<br /><span className="text-zinc-400">Manager.</span></h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-zinc-400 sm:text-lg">One home for artists, DJs and creators to manage gigs, invoices, revenue, media kits and a live Talent Card that’s ready to share.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row"><button type="button" onClick={() => openAuth('signup')} className={`${BUTTON_PRIMARY} rounded-full px-6`}>Get Started Free <ArrowRight className="h-4 w-4" /></button><Link to="/card/byom" className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.03] px-5 py-3 text-sm font-medium text-zinc-200 transition hover:bg-white/[0.08]">Explore Official BYOM Card</Link></div>
          <div className="mt-9 flex items-center gap-3 text-xs text-zinc-500"><span className="flex -space-x-2"><span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#09090b] bg-[#252529]"><Music2 className="h-3 w-3" /></span><span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#09090b] bg-[#303034]"><Camera className="h-3 w-3" /></span><span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#09090b] bg-[#3a3a3f]"><Network className="h-3 w-3" /></span></span><span>Built for the people behind the sound and the story.</span></div>
        </div>
        <DashboardPreview />
      </div>
      <a href="#features" aria-label="Scroll to features" className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 text-zinc-600 transition hover:text-white md:block"><ArrowDownRight className="h-5 w-5" /></a>
    </section>

    <section id="features" className="scroll-mt-24 mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="max-w-xl"><p className="text-[10px] font-medium tracking-[0.2em] text-zinc-500 uppercase">One connected workspace</p><h2 className="mt-4 font-display text-2xl font-semibold text-white sm:text-3xl">Everything you need to move forward.</h2><p className="mt-4 text-sm leading-6 text-zinc-400">Less admin between you and the next opportunity. Keep your work organized and your profile ready to send.</p></div>
      <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        {features.map(({ icon: Icon, title, text }, index) => <article key={title} style={{ animationDelay: `${index * 70}ms` }} className={`animate-fade-up group rounded-2xl border border-white/[0.08] bg-[#141417] p-6 transition duration-300 hover:-translate-y-1 hover:border-white/20 hover:bg-[#18181b] ${index === 0 || index === 3 ? 'lg:col-span-2' : 'lg:col-span-1'} ${index === 4 ? 'sm:col-span-2 lg:col-span-2' : ''}`}><span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]"><Icon className="h-4 w-4 text-zinc-200" /></span><h3 className="mt-5 text-sm font-semibold text-white">{title}</h3><p className="mt-2 text-sm leading-6 text-zinc-400">{text}</p></article>)}
        <article id="talent-card" className="scroll-mt-24 relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#18181b] p-6 sm:col-span-2 lg:col-span-2"><span className="text-[10px] tracking-[0.2em] text-zinc-500 uppercase">Your public presence</span><div className="mt-4 flex items-start justify-between gap-4"><div><h3 className="font-display text-lg font-medium text-white">Your Talent Card, live.</h3><p className="mt-2 max-w-sm text-sm leading-6 text-zinc-400">One polished link for your bio, socials, press photos and booking enquiries, with the official BYOM card close by.</p></div><BadgeCheck className="h-6 w-6 shrink-0 text-zinc-200" /></div><Link to="/card/byom" className="mt-5 inline-flex items-center gap-2 text-xs font-medium text-white hover:text-zinc-300">See the BYOM card <ArrowRight className="h-3.5 w-3.5" /></Link></article>
      </div>
    </section>

    <section id="how-it-works" className="scroll-mt-24 border-y border-white/[0.06] bg-[#0d0d0f]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 md:grid-cols-2 md:items-center lg:px-8 lg:py-24"><div><p className="text-[10px] font-medium tracking-[0.2em] text-zinc-500 uppercase">How it works</p><h2 className="mt-4 font-display text-2xl font-semibold text-white sm:text-3xl">Set up once. Share everywhere.</h2><p className="mt-4 max-w-lg text-sm leading-6 text-zinc-400">Create your account, build your Talent Card and keep the practical side of your creative work in sync. When someone needs your details, send one link.</p><button type="button" onClick={() => openAuth('signup')} className={`${BUTTON_PRIMARY} mt-7 rounded-full`}>Create your free account <ArrowRight className="h-4 w-4" /></button></div>
        <div className="grid gap-3 sm:grid-cols-3">{[['01', 'Create your profile'], ['02', 'Organize your work'], ['03', 'Share your card']].map(([number, title]) => <div key={number} className="rounded-2xl border border-white/10 bg-[#141417] p-5"><p className="font-display text-xs text-zinc-500">{number}</p><p className="mt-8 text-sm font-medium text-white">{title}</p></div>)}</div></div>
    </section>

    <section id="auth" className="scroll-mt-24 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-6 rounded-3xl border border-white/10 bg-[#141417] p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
        <div><p className="text-[10px] tracking-[0.2em] text-zinc-500 uppercase">Your next step</p><h2 className="mt-3 font-display text-xl font-semibold text-white">Bring your creative work together.</h2><p className="mt-2 text-sm text-zinc-400">Create your profile and share a Talent Card built for your next opportunity.</p></div>
        <div className="flex shrink-0 flex-wrap gap-2"><button type="button" onClick={() => openAuth('signin')} className="rounded-full border border-white/15 px-5 py-2.5 text-sm text-zinc-200 hover:bg-white/5">Sign In</button><button type="button" onClick={() => openAuth('signup')} className={`${BUTTON_PRIMARY} rounded-full`}>Create Account <ArrowRight className="h-4 w-4" /></button></div>
      </div>
    </section>

    <footer className="border-t border-white/[0.08] bg-[#09090B]">
      <div className="mx-auto max-w-7xl px-6 py-9 lg:px-10">
        <div className="flex flex-col gap-6 border-b border-white/[0.08] pb-7 md:flex-row md:items-center md:justify-between">
          <Link to="/" aria-label="BYOM home" className="flex items-center gap-3">
            <BrandLogo height={34} />
            <span className="text-sm text-zinc-400">Be Your Own Manager</span>
          </Link>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-zinc-400">
            <Link to="/card/byom" className="transition hover:text-white">Official BYOM Card</Link>
            <Link to="/download" className="transition hover:text-white">Get the App</Link>
            <a href="#features" className="transition hover:text-white">Features</a>
            <button type="button" onClick={() => openAuth('signin')} className="transition hover:text-white">Sign In</button>
            <a href="mailto:support@pianoland.co.za" className="transition hover:text-white">Support</a>
          </nav>
        </div>
        <div className="flex flex-col gap-3 pt-5 text-[11px] text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 B.Y.O.M. Powered by Pianoland.</p>
          <nav aria-label="Legal links" className="flex items-center gap-5"><Link to="/privacy" className="transition hover:text-zinc-300">Privacy</Link><Link to="/terms" className="transition hover:text-zinc-300">Terms</Link></nav>
        </div>
      </div>
    </footer>
    {authMode && <AuthDialog initialMode={authMode} onClose={() => setAuthMode(null)} />}
  </main>
}
