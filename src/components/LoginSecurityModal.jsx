import { useState } from 'react'
import { createPortal } from 'react-dom'
import Modal from './Modal'
import TextField from './TextField'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { MIN_PASSWORD_LENGTH, normalizeEmail } from '../lib/auth'
import { BUTTON_PRIMARY } from '../lib/classes'
import { supabase } from '../lib/supabase'
import { logError } from '../lib/sync'

export default function LoginSecurityModal({ onClose }) {
  const { currentUser } = useAuth()
  const { notify } = useToast()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [emailError, setEmailError] = useState('')
  const [savingEmail, setSavingEmail] = useState(false)

  const submitPassword = async (event) => {
    event.preventDefault()
    if (password.length < MIN_PASSWORD_LENGTH) {
      setPasswordError(`Use at least ${MIN_PASSWORD_LENGTH} characters`)
      return
    }
    if (password !== confirm) {
      setPasswordError('Passwords do not match')
      return
    }
    setPasswordError('')
    setSavingPassword(true)
    const { error } = await supabase.auth.updateUser({ password })
    setSavingPassword(false)
    if (error) {
      logError('change password', error)
      notify('Could not update the password', 'error')
      return
    }
    setPassword('')
    setConfirm('')
    notify('Password updated')
  }

  const submitEmail = async (event) => {
    event.preventDefault()
    const email = normalizeEmail(newEmail)
    if (!email.includes('@')) {
      setEmailError('Enter a valid email address')
      return
    }
    if (email === normalizeEmail(currentUser?.email ?? '')) {
      setEmailError('That is already your email')
      return
    }
    setEmailError('')
    setSavingEmail(true)
    const { error } = await supabase.auth.updateUser({ email })
    setSavingEmail(false)
    if (error) {
      logError('change email', error)
      notify('Could not start the email change', 'error')
      return
    }
    setNewEmail('')
    notify('Confirmation sent. Check both inboxes to finish the change.')
  }

  return createPortal(
    <Modal title="Login & Security" onClose={onClose} widthClass="max-w-lg">
      <div className="flex flex-col gap-6 p-1">
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-white">Change password</h3>
          <form onSubmit={submitPassword} className="flex flex-col gap-3">
            <TextField
              label="New password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={passwordError}
            />
            <TextField
              label="Confirm new password"
              type="password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
            />
            <div className="flex justify-end">
              <button type="submit" disabled={savingPassword || !password} className={BUTTON_PRIMARY}>
                {savingPassword ? 'Updating...' : 'Update password'}
              </button>
            </div>
          </form>
        </section>

        <section className="flex flex-col gap-3 border-t border-white/10 pt-6">
          <h3 className="text-sm font-semibold text-white">Change email</h3>
          <p className="text-xs text-zinc-500">
            Current email: <span className="text-zinc-300">{currentUser?.email || 'Not set'}</span>
          </p>
          <form onSubmit={submitEmail} className="flex flex-col gap-3">
            <TextField
              label="New email"
              type="email"
              value={newEmail}
              onChange={(event) => setNewEmail(event.target.value)}
              error={emailError}
            />
            <div className="flex justify-end">
              <button type="submit" disabled={savingEmail || !newEmail} className={BUTTON_PRIMARY}>
                {savingEmail ? 'Sending...' : 'Send confirmation'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </Modal>,
    document.body,
  )
}
