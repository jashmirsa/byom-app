import { FormEvent, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { getAppRelease } from '../services/appReleaseService'
import { platform } from '../utils/platform'
import Modal from './Modal'

const fieldClass = 'mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-black/25 px-3 text-sm text-white outline-none focus:border-accent/50'

export default function BetaFeedbackModal({ onClose }: { onClose: () => void }) {
  const { currentUser } = useAuth()
  const [category, setCategory] = useState('Bug')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!currentUser?.id || !currentUser.email) {
      setError('Please sign in again before sending feedback.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const release = await getAppRelease().catch(() => null)
      const { error: insertError } = await supabase.from('beta_feedback').insert({
        user_id: currentUser.id,
        user_email: currentUser.email,
        category,
        platform: platform === 'android-app' ? 'Android App' : 'Windows Desktop',
        app_version: release?.version_tag ?? 'v1.0.0-beta',
        message: message.trim(),
      })
      if (insertError) throw insertError
      setSent(true)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Feedback could not be sent. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return <Modal title="Beta Feedback" onClose={onClose} widthClass="max-w-xl">
    {sent ? <div className="py-5 text-center"><p className="font-['Unbounded'] text-base text-white">Thanks for helping BYOM improve.</p><p className="mt-2 text-sm text-zinc-400">Your feedback was sent to the Command Center.</p><button type="button" onClick={onClose} className="mt-6 rounded-xl bg-white px-5 py-2.5 text-sm font-medium text-zinc-950">Done</button></div> : <form onSubmit={submit} className="space-y-4">
      <p className="text-sm leading-6 text-zinc-400">Tell us what happened or what would make BYOM better. Your signed-in email and app version are attached automatically.</p>
      <label className="block text-xs text-zinc-300">Category<select className={fieldClass} value={category} onChange={(event) => setCategory(event.target.value)}><option>Bug</option><option>UI/UX</option><option>Feature Request</option></select></label>
      <label className="block text-xs text-zinc-300">Feedback<textarea required minLength={1} maxLength={5000} rows={5} className={`${fieldClass} py-3`} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Describe the issue or idea…" /></label>
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <button type="submit" disabled={busy || !message.trim()} className="min-h-11 w-full rounded-xl bg-white px-5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-50">{busy ? 'Sending…' : 'Send feedback'}</button>
    </form>}
  </Modal>
}
