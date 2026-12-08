import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { BUTTON_PRIMARY } from '../../lib/classes'
import AuthLayout from './AuthLayout'

export default function ResetPassword() {
  const { updatePassword } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setBusy(true)
    setError('')
    const result = await updatePassword(password)
    setBusy(false)
    if (!result.ok) setError(result.error)
    else navigate('/login', { replace: true, state: { passwordUpdated: true } })
  }

  return <AuthLayout title="Choose a new password" subtitle="Enter and confirm your new password." footer={<Link to="/login" className="text-zinc-200 underline hover:text-white">Back to sign in</Link>}>
    <form onSubmit={submit} className="flex flex-col gap-4">
      <label className="text-xs text-zinc-400">New password<input required minLength={6} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 w-full rounded-xl border border-white/20 bg-white/5 px-3.5 py-2.5 text-sm text-white outline-none focus:border-white/50" /></label>
      <label className="text-xs text-zinc-400">Confirm new password<input required type="password" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} className="mt-1.5 w-full rounded-xl border border-white/20 bg-white/5 px-3.5 py-2.5 text-sm text-white outline-none focus:border-white/50" /></label>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      <button type="submit" disabled={busy} className={`${BUTTON_PRIMARY} w-full`}>{busy ? 'Updating…' : 'Update password'}</button>
    </form>
  </AuthLayout>
}
