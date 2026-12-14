import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, ExternalLink, Eye, Lock } from 'lucide-react'
import CardDownloads from '../../components/CardDownloads'
import AdminEditProfileModal from '../../components/AdminEditProfileModal'
import CardProfile from '../../components/CardProfile'
import Modal from '../../components/Modal'
import PageHeader from '../../components/PageHeader'
import Segmented from '../../components/Segmented'
import { useAuth } from '../../context/AuthContext'
import { useBooking } from '../../context/BookingContext'
import { useMedia } from '../../context/MediaContext'
import { useToast } from '../../context/ToastContext'
import { STATUSES } from '../../lib/auth'
import { isCancelledGig } from '../../lib/bookings'
import { startOfToday, toIsoDate } from '../../lib/format'
import { ACCOUNT_TYPE_LABELS } from '../../lib/accountLabels'
import { useCardMedia } from '../../lib/publicCard'
import { hasPressKitContent } from '../../lib/mediaRows'
import { fetchDjPrepStatuses, toggleDjPrepAccess } from '../../lib/djAdminUnlock'
import { usePluginAccess } from './usePluginAccess'

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: STATUSES.PENDING, label: 'Pending' },
  { value: STATUSES.APPROVED, label: 'Approved' },
  { value: STATUSES.SUSPENDED, label: 'Suspended' },
]

const SMALL_BUTTON = 'rounded-lg border border-white/10 px-2.5 py-1 text-xs text-zinc-200 transition hover:bg-white/[0.06] disabled:opacity-40'
const STATUS_STYLES = {
  [STATUSES.PENDING]: 'border-amber-300/40 text-amber-200',
  [STATUSES.APPROVED]: 'border-emerald-300/40 text-emerald-200',
  [STATUSES.SUSPENDED]: 'border-rose-300/40 text-rose-200',
}

export default function UserManagement() {
  const { users, currentUser, approveUser, rejectUser, setStatus, setVerified, updateUser, deleteUser } = useAuth()
  const { notify } = useToast()
  const { gigs } = useBooking()
  const { youtubeMixes, pressKit } = useMedia()
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [inspectingId, setInspectingId] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [djUnlocks, setDjUnlocks] = useState({})
  const [togglingDjId, setTogglingDjId] = useState(null)
  const pluginAccess = usePluginAccess()

  useEffect(() => {
    let cancelled = false
    fetchDjPrepStatuses().then((result) => {
      if (cancelled) return
      if (result.ok) setDjUnlocks(result.statuses)
      else notify(`Could not load BYOM DJ status: ${result.error}`, 'error')
    })
    return () => {
      cancelled = true
    }
  }, [notify])

  // Read live from the user list so the verified toggle updates the inspector immediately.
  const inspected = users.find((user) => user.id === inspectingId) ?? null
  const editing = users.find((user) => user.id === editingId) ?? null
  const inspectedMedia = useCardMedia(inspected?.id)
  const today = toIsoDate(startOfToday())
  const upcomingCount = gigs.filter((gig) => gig.date >= today && !isCancelledGig(gig)).length
  const featuredMixes = youtubeMixes.filter((mix) => mix.featured)

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return users.filter((user) => {
      if (filter !== 'all' && user.status !== filter) return false
      if (!needle) return true
      return [user.brandKit?.displayName, user.brandKit?.username, user.email]
        .some((field) => (field ?? '').toLowerCase().includes(needle))
    })
  }, [users, filter, query])

  const handleDelete = (user) => {
    if (!window.confirm(`Delete ${user.email}? This cannot be undone.`)) return
    deleteUser(user.id)
    notify(`${user.email} deleted`, 'info')
  }

  const toggleRole = (user) => {
    const nextRole = user.role === 'admin' ? 'user' : 'admin'
    updateUser(user.id, { role: nextRole })
    notify(`${user.brandKit?.displayName} is now ${nextRole === 'admin' ? 'an admin' : 'a user'}`)
  }

  const toggleDjAccess = async (user) => {
    const wasActive = djUnlocks[user.id] === true
    const nextState = !wasActive
    setTogglingDjId(user.id)
    setDjUnlocks((prev) => ({ ...prev, [user.id]: nextState }))
    try {
      const result = await toggleDjPrepAccess(user.id, nextState, currentUser?.id)
      if (result.ok) {
        notify(nextState ? 'BYOM DJ activated' : 'BYOM DJ deactivated', 'success')
      } else {
        setDjUnlocks((prev) => ({ ...prev, [user.id]: wasActive }))
        notify(`Error: ${result.error}`, 'error')
      }
    } finally {
      setTogglingDjId(null)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Admin Studio"
        title="User Management"
        description="Approve sign-ups, verify creators, suspend accounts and manage roles."
      />

      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <Segmented label="Filter by status" options={FILTERS} value={filter} onChange={setFilter} />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search name, username or email"
          aria-label="Search users"
          className="w-full rounded-xl border border-white/20 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-white/50 lg:max-w-xs"
        />
      </div>

      <div className="glass overflow-x-auto rounded-2xl">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-white/10 text-xs tracking-wide text-zinc-400 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">User</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Verified</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {filtered.map((user) => {
              const isSelf = user.id === currentUser?.id
              return (
                <tr key={user.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-white">
                      {user.brandKit?.displayName}
                      {isSelf && <span className="ml-2 text-xs text-zinc-500">(you)</span>}
                    </p>
                    <p className="text-xs text-zinc-400">{user.email}</p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-zinc-300">{ACCOUNT_TYPE_LABELS[user.accountType] ?? user.accountType}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] capitalize ${STATUS_STYLES[user.status] ?? ''}`}>
                      {user.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button type="button" onClick={() => setVerified(user.id, !user.isVerified)} className={SMALL_BUTTON}>
                      {user.isVerified ? 'Verified · remove' : 'Verify'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-zinc-300">{user.role === 'admin' ? 'Admin' : 'User'}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <button type="button" onClick={() => setInspectingId(user.id)} className={`${SMALL_BUTTON} inline-flex items-center gap-1.5`}>
                        <Eye className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        View Card
                      </button>
                      <button type="button" onClick={() => setEditingId(user.id)} className={SMALL_BUTTON}>
                        Edit Card
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleDjAccess(user)}
                        disabled={togglingDjId === user.id}
                        aria-pressed={djUnlocks[user.id] === true}
                        title="Activate or deactivate BYOM DJ for this user"
                        className={
                          djUnlocks[user.id] === true
                            ? 'inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/10 px-2.5 py-1 text-xs text-accent transition hover:bg-accent/20 disabled:opacity-40'
                            : `${SMALL_BUTTON} inline-flex items-center gap-1.5 disabled:opacity-40`
                        }
                      >
                        {djUnlocks[user.id] === true ? (
                          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <Lock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        )}
                        {djUnlocks[user.id] === true ? 'DJ Active (Deactivate)' : 'Activate DJ'}
                      </button>
                      {pluginAccess.plugins.map((plugin) => {
                        const name = plugin.manifest_json?.name ?? plugin.name
                        const unlocked = pluginAccess.isUnlocked(user.id, plugin.id)
                        const busy = pluginAccess.busyKey === `${user.id}:${plugin.id}`
                        return (
                          <button
                            key={plugin.id}
                            type="button"
                            onClick={() => pluginAccess.toggle(user.id, plugin)}
                            disabled={busy}
                            aria-pressed={unlocked}
                            title={`${unlocked ? 'Revoke' : 'Master unlock'} ${name} for this user`}
                            className={unlocked ? 'rounded-lg border border-emerald-300/40 bg-emerald-400/10 px-2.5 py-1 text-xs text-emerald-200 transition hover:bg-emerald-400/20 disabled:opacity-40' : `${SMALL_BUTTON} disabled:opacity-40`}
                          >
                            {unlocked ? `Revoke ${name}` : `Unlock ${name}`}
                          </button>
                        )
                      })}
                      {user.status === STATUSES.PENDING && (
                        <>
                          <button type="button" onClick={() => { approveUser(user.id); notify(`${user.brandKit?.displayName} approved`) }} className={SMALL_BUTTON}>
                            Approve
                          </button>
                          <button type="button" onClick={() => { rejectUser(user.id); notify('Sign-up rejected', 'info') }} className={SMALL_BUTTON}>
                            Reject
                          </button>
                        </>
                      )}
                      {user.status === STATUSES.APPROVED && !isSelf && (
                        <button type="button" onClick={() => setStatus(user.id, STATUSES.SUSPENDED)} className={SMALL_BUTTON}>
                          Suspend
                        </button>
                      )}
                      {user.status === STATUSES.SUSPENDED && (
                        <button type="button" onClick={() => setStatus(user.id, STATUSES.APPROVED)} className={SMALL_BUTTON}>
                          Reactivate
                        </button>
                      )}
                      {!isSelf && (
                        <>
                          <button type="button" onClick={() => toggleRole(user)} className={SMALL_BUTTON}>
                            {user.role === 'admin' ? 'Remove admin' : 'Make admin'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(user)}
                            className="rounded-lg border border-rose-300/30 px-2.5 py-1 text-xs text-rose-200 transition hover:bg-rose-400/10"
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm text-zinc-400">
                  No users match this view.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && <AdminEditProfileModal key={editing.id} user={editing} onClose={() => setEditingId(null)} />}

      {inspected && (
        <Modal title={`Card inspector: ${inspected.brandKit?.displayName}`} onClose={() => setInspectingId(null)}>
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setVerified(inspected.id, !inspected.isVerified)} className={SMALL_BUTTON}>
                {inspected.isVerified ? 'Remove blue badge' : 'Verify with blue badge'}
              </button>
              {inspected.status === STATUSES.PENDING && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      approveUser(inspected.id)
                      notify(`${inspected.brandKit?.displayName} approved`)
                    }}
                    className={SMALL_BUTTON}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      rejectUser(inspected.id)
                      setInspectingId(null)
                      notify('Sign-up rejected', 'info')
                    }}
                    className={SMALL_BUTTON}
                  >
                    Reject
                  </button>
                </>
              )}
              <a
                href={`/card/${inspected.brandKit?.username}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`${SMALL_BUTTON} inline-flex items-center gap-1.5`}
              >
                <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Open public link
              </a>
            </div>
            <p className="text-xs text-zinc-500">
              Public URL: <span className="text-zinc-300">/card/{inspected.brandKit?.username}</span>
            </p>
            <CardProfile
              owner={inspected}
              upcomingCount={upcomingCount}
              featuredMixes={featuredMixes}
              hasPressLink={hasPressKitContent(inspectedMedia)}
            />
            <CardDownloads owner={inspected} media={inspectedMedia} />
          </div>
        </Modal>
      )}
    </>
  )
}
