import { useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import TextField from '../../components/TextField'
import { useAdmin } from '../../context/AdminContext'
import { useAuth } from '../../context/AuthContext'
import { useNotifications } from '../../context/NotificationsContext'
import { useToast } from '../../context/ToastContext'
import { audienceMatches, STATUSES } from '../../lib/auth'
import { AUDIENCE_OPTIONS, BROADCAST_CATEGORIES } from '../../lib/adminSettings'
import { BUTTON_PRIMARY } from '../../lib/classes'
import { formatTimestamp } from '../../lib/notifications'
import { buildBccMailto, isPromoEmailConnected, sendPromoEmail } from '../../lib/promoEmail'
import HeroPromoEditor from './HeroPromoEditor'

const EMPTY_FORM = {
  title: '',
  body: '',
  category: BROADCAST_CATEGORIES[0],
  audience: 'all',
  userId: '',
  sendEmail: false,
  ctaLink: '',
}

export default function Broadcast() {
  const { users } = useAuth()
  const { pushUpdate } = useNotifications()
  const { broadcasts, addBroadcast, deleteBroadcast } = useAdmin()
  const { notify } = useToast()
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState('')

  const approvedUsers = useMemo(() => users.filter((user) => user.status === STATUSES.APPROVED), [users])
  const audienceValue = form.audience === 'user' ? `user:${form.userId}` : form.audience

  const recipients = useMemo(
    () => approvedUsers.filter((user) => audienceMatches(user, audienceValue)),
    [approvedUsers, audienceValue],
  )

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const handleSend = (event) => {
    event.preventDefault()
    const title = form.title.trim()
    const body = form.body.trim()
    if (!title || !body) {
      setError('Add a title and message.')
      return
    }
    if (form.audience === 'user' && !form.userId) {
      setError('Choose a user to send to.')
      return
    }
    if (recipients.length === 0) {
      setError('No approved users match this audience.')
      return
    }
    setError('')

    pushUpdate({ title, body, category: form.category, audience: audienceValue })
    const audienceLabel = AUDIENCE_OPTIONS.find((option) => option.value === form.audience)?.label ?? 'Audience'
    addBroadcast({
      title,
      body,
      category: form.category,
      audience: audienceValue,
      audienceLabel,
      recipientCount: recipients.length,
      ctaLink: form.ctaLink.trim(),
    })

    if (form.sendEmail) {
      const emails = recipients.map((user) => user.email)
      const payload = { recipients: emails, subject: title, body, ctaLink: form.ctaLink.trim() }
      if (isPromoEmailConnected()) {
        sendPromoEmail(payload)
          .then(() => notify(`Email sent to ${emails.length} recipients`))
          .catch(() => notify('Email could not be sent', 'error'))
      } else {
        window.location.href = buildBccMailto({ recipients: emails, subject: title, body })
      }
    }

    notify(`Update sent to ${recipients.length} ${recipients.length === 1 ? 'user' : 'users'}`)
    setForm(EMPTY_FORM)
  }

  return (
    <>
      <PageHeader
        eyebrow="Admin Studio"
        title="Broadcast"
        description="Send an in-app update to a chosen audience, optionally with email."
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_360px]">
        <form onSubmit={handleSend} className="glass flex flex-col gap-5 rounded-2xl p-6" noValidate>
          <TextField label="Title" value={form.title} onChange={set('title')} />
          <TextField label="Message" value={form.body} onChange={set('body')} rows={4} />
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <TextField label="Category" value={form.category} onChange={set('category')} options={BROADCAST_CATEGORIES} />
            <TextField label="Audience" value={form.audience} onChange={set('audience')} options={AUDIENCE_OPTIONS} />
          </div>
          {form.audience === 'user' && (
            <TextField
              label="Recipient"
              value={form.userId}
              onChange={set('userId')}
              options={[{ value: '', label: 'Choose a user' }, ...approvedUsers.map((user) => ({ value: user.id, label: `${user.brandKit?.displayName} (${user.email})` }))]}
            />
          )}
          <TextField label="Link (optional)" value={form.ctaLink} onChange={set('ctaLink')} placeholder="https://" />
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input
              type="checkbox"
              checked={form.sendEmail}
              onChange={(event) => setForm((current) => ({ ...current, sendEmail: event.target.checked }))}
              className="h-4 w-4 accent-white"
            />
            Also send by email
          </label>
          {!isPromoEmailConnected() && form.sendEmail && (
            <p className="text-xs text-zinc-500">No email service is connected. A BCC email draft will open instead.</p>
          )}
          <p className="text-xs text-zinc-400">
            Will reach {recipients.length} approved {recipients.length === 1 ? 'user' : 'users'}.
          </p>
          {error && (
            <p role="alert" className="text-sm text-rose-300">
              {error}
            </p>
          )}
          <div className="flex justify-end">
            <button type="submit" className={BUTTON_PRIMARY}>
              Send update
            </button>
          </div>
        </form>

        <section className="glass flex flex-col gap-4 rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-white">Sent history</h2>
          {broadcasts.length === 0 ? (
            <p className="text-sm text-zinc-400">Nothing sent yet.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-white/10">
              {broadcasts.map((item) => (
                <li key={item.id} className="flex items-start gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white">{item.title}</p>
                    <p className="text-xs text-zinc-400">
                      {item.category} · {item.audienceLabel} · {item.recipientCount} recipients
                    </p>
                    <p className="mt-1 text-xs text-zinc-500">{formatTimestamp(item.createdAt)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteBroadcast(item.id)}
                    aria-label={`Delete ${item.title}`}
                    className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="mt-6">
        <HeroPromoEditor />
      </div>
    </>
  )
}
