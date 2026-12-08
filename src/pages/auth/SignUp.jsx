import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import Segmented from '../../components/Segmented'
import TextField from '../../components/TextField'
import { useAdmin } from '../../context/AdminContext'
import { useAuth } from '../../context/AuthContext'
import { DEFAULT_PATH } from '../../data/navigation'
import { BUTTON_PRIMARY } from '../../lib/classes'
import AuthLayout from './AuthLayout'

const EMPTY_FORM = { displayName: '', username: '', email: '', password: '', confirm: '', accountType: 'dj' }
const ACCOUNT_OPTIONS = [
  { value: 'dj', label: 'Artist / DJ' },
  { value: 'influencer', label: 'Influencer' },
]

export default function SignUp() {
  const { currentUser, signUp } = useAuth()
  const { settings } = useAdmin()
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  if (currentUser) return <Navigate to={DEFAULT_PATH} replace />

  if (!settings.toggles.allowSignups) {
    return (
      <AuthLayout
        title="Sign-ups are closed"
        subtitle={`Contact ${settings.supportEmail} to request access.`}
        footer={
          <Link to="/login" className="text-zinc-200 underline hover:text-white">
            Back to sign in
          </Link>
        }
      />
    )
  }

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  // The handle_new_user trigger sets pending or approved from the platform's requireApproval setting.
  const handleSubmit = async (event) => {
    event.preventDefault()
    if (form.password !== form.confirm) {
      setError('Passwords do not match.')
      return
    }
    setError('')
    setNotice('')
    const result = await signUp({
      displayName: form.displayName.trim(),
      username: form.username.trim(),
      email: form.email.trim(),
      password: form.password,
      accountType: form.accountType,
    })
    if (!result.ok) {
      setError(result.error)
    } else if (result.needsConfirmation) {
      setNotice('Check your email to confirm your account, then sign in.')
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle={
        settings.toggles.requireApproval
          ? 'New accounts are reviewed by Pianoland before the full app unlocks.'
          : 'Set up your booking card in minutes.'
      }
      footer={
        <Link to="/login" className="text-zinc-200 underline hover:text-white">
          Already have an account? Sign in
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <div className="flex flex-col gap-1.5">
          <span className="text-xs tracking-wide text-zinc-400 uppercase">I am a</span>
          <Segmented label="Account type" options={ACCOUNT_OPTIONS} value={form.accountType} onChange={(accountType) => setForm((current) => ({ ...current, accountType }))} />
        </div>
        
        <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
          <p className="text-xs text-zinc-400">
            <span className="font-semibold text-white">Choose carefully:</span> Each B.Y.O.M account supports one role only (Artist / DJ or Influencer) and cannot be switched or combined later.
          </p>
        </div>

        <TextField label="Display name" value={form.displayName} onChange={set('displayName')} />
        <TextField label="Username / card link" value={form.username} onChange={set('username')} placeholder="Defaults to your display name" />
        <TextField label="Email" type="email" value={form.email} onChange={set('email')} />
        <TextField label="Password" type="password" value={form.password} onChange={set('password')} placeholder="At least 6 characters" />
        <TextField label="Confirm password" type="password" value={form.confirm} onChange={set('confirm')} />
        {error && (
          <p role="alert" className="text-sm text-rose-300">
            {error}
          </p>
        )}
        {notice && <p className="text-sm text-zinc-300">{notice}</p>}
        <button type="submit" className={`${BUTTON_PRIMARY} w-full`}>
          Create account
        </button>
      </form>
    </AuthLayout>
  )
}
