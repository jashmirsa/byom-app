import { useState } from 'react'
import { Copy } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import Segmented from '../../components/Segmented'
import TextField from '../../components/TextField'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { generateTempPassword } from '../../lib/auth'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'

const EMPTY_FORM = { displayName: '', username: '', email: '', password: '', accountType: 'dj', role: 'user', isVerified: false }
const ACCOUNT_OPTIONS = [
  { value: 'dj', label: 'Artist / DJ' },
  { value: 'influencer', label: 'Influencer' },
]
const ROLE_OPTIONS = [
  { value: 'user', label: 'User' },
  { value: 'admin', label: 'Admin' },
]

export default function CreateUser() {
  const { validateNewAccount, createUserByAdmin } = useAuth()
  const { notify } = useToast()
  const [form, setForm] = useState({ ...EMPTY_FORM, password: generateTempPassword() })
  const [error, setError] = useState('')
  const [created, setCreated] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    const input = { ...form, displayName: form.displayName.trim(), email: form.email.trim(), username: form.username.trim() }
    const validation = validateNewAccount(input)
    if (validation) {
      setError(validation)
      return
    }
    setSubmitting(true)
    const result = await createUserByAdmin(input)
    setSubmitting(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setCreated({ name: input.displayName, email: input.email, password: input.password })
    setError('')
    setForm({ ...EMPTY_FORM, password: generateTempPassword() })
    notify(`${input.displayName} created`)
  }

  const copyCredentials = () => {
    if (!created) return
    navigator.clipboard?.writeText(`Email: ${created.email}\nTemporary password: ${created.password}`)
    notify('Credentials copied')
  }

  return (
    <>
      <PageHeader
        eyebrow="Admin Studio"
        title="Create User"
        description="Create an approved account and share the temporary password securely."
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_320px]">
        <form onSubmit={handleSubmit} className="glass flex flex-col gap-5 rounded-2xl p-6" noValidate>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <TextField label="Display name" value={form.displayName} onChange={set('displayName')} />
            <TextField label="Username / card link" value={form.username} onChange={set('username')} placeholder="Defaults to display name" />
            <TextField label="Email" type="email" value={form.email} onChange={set('email')} />
            <TextField label="Temporary password" value={form.password} onChange={set('password')} />
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs tracking-wide text-zinc-400 uppercase">Account type</span>
              <Segmented label="Account type" options={ACCOUNT_OPTIONS} value={form.accountType} onChange={(accountType) => setForm((current) => ({ ...current, accountType }))} />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-xs tracking-wide text-zinc-400 uppercase">Role</span>
              <Segmented label="Role" options={ROLE_OPTIONS} value={form.role} onChange={(role) => setForm((current) => ({ ...current, role }))} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input
              type="checkbox"
              checked={form.isVerified}
              onChange={(event) => setForm((current) => ({ ...current, isVerified: event.target.checked }))}
              className="h-4 w-4 accent-white"
            />
            Start as a verified account
          </label>
          {error && (
            <p role="alert" className="text-sm text-rose-300">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => setForm((current) => ({ ...current, password: generateTempPassword() }))} className={BUTTON_GHOST}>
              Regenerate password
            </button>
            <button type="submit" disabled={submitting} className={BUTTON_PRIMARY}>
              {submitting ? 'Creating...' : 'Create user'}
            </button>
          </div>
        </form>

        <aside className="glass flex h-fit flex-col gap-4 rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-white">Last created</h2>
          {created ? (
            <>
              <div className="text-sm text-zinc-300">
                <p className="font-medium text-white">{created.name}</p>
                <p>{created.email}</p>
                <p className="mt-2 text-xs text-zinc-500">Temporary password</p>
                <p className="font-mono text-white">{created.password}</p>
              </div>
              <button type="button" onClick={copyCredentials} className={BUTTON_GHOST}>
                <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Copy credentials
              </button>
            </>
          ) : (
            <p className="text-sm text-zinc-400">Created accounts appear here once saved.</p>
          )}
        </aside>
      </div>
    </>
  )
}
