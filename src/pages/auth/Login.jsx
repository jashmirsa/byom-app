import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import TextField from '../../components/TextField'
import { useAdmin } from '../../context/AdminContext'
import { useAuth } from '../../context/AuthContext'
import { DEFAULT_PATH } from '../../data/navigation'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'
import { UNIFIED_ADMIN_EMAIL } from '../../lib/auth'
import AuthLayout from './AuthLayout'

export default function Login() {
  const location = useLocation()
  const { currentUser, login } = useAuth()
  const { settings } = useAdmin()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Once a session exists, the route guard decides whether to show the app or the pending screen.
  if (currentUser) return <Navigate to={location.state?.from ?? DEFAULT_PATH} replace />

  const signIn = async (address, secret) => {
    setError('')
    setSubmitting(true)
    const result = await login(address, secret)
    setSubmitting(false)
    if (!result.ok) setError(result.error)
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    signIn(email.trim(), password)
  }

  // Pre-fills the demo email only. The password is never stored in the app.
  const handleDemo = () => {
    setEmail(UNIFIED_ADMIN_EMAIL)
    setPassword('')
    setError('')
  }

  return (
    <AuthLayout
      title={settings.loginHeadline}
      subtitle={settings.loginTagline}
      footer={
        <div className="flex flex-col gap-2">
          {settings.toggles.allowSignups && (
            <p>
              New to B.Y.O.M?{' '}
              <Link to="/signup" className="text-zinc-200 underline hover:text-white">
                Create an account
              </Link>
            </p>
          )}
          <p>Need help? {settings.supportEmail}</p>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <TextField label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        <TextField label="Password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <input
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
            className="h-4 w-4 accent-white"
          />
          Remember me on this device
        </label>
        {error && (
          <p role="alert" className="text-sm text-rose-300">
            {error}
          </p>
        )}
        <button type="submit" disabled={submitting} className={`${BUTTON_PRIMARY} w-full`}>
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>
        <button type="button" onClick={handleDemo} className={`${BUTTON_GHOST} w-full`}>
          Quick Demo Access: Jashmir (Admin)
        </button>
      </form>
    </AuthLayout>
  )
}
