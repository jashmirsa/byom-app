import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import HomepageView from '../components/homepage/HomepageView'
import useHomepageSettings from '../hooks/useHomepageSettings'
import { useAdmin } from '../context/AdminContext'
import { useAuth } from '../context/AuthContext'
import { DEFAULT_PATH } from '../data/navigation'
import { BUTTON_PRIMARY, FIELD_INPUT } from '../lib/classes'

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

export default function LandingPage() {
  const { currentUser } = useAuth()
  const { settings: homepage } = useHomepageSettings()
  const [authMode, setAuthMode] = useState(null)
  if (currentUser) return <Navigate to={DEFAULT_PATH} replace />
  const openAuth = (mode = 'signup') => setAuthMode(mode)

  return <main>
    <HomepageView settings={homepage} onOpenAuth={openAuth} />
    {authMode && <AuthDialog initialMode={authMode} onClose={() => setAuthMode(null)} />}
  </main>
}
