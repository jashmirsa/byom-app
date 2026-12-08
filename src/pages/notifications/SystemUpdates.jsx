import { Check } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import { useAuth } from '../../context/AuthContext'
import { useNotifications } from '../../context/NotificationsContext'
import { audienceMatches } from '../../lib/auth'
import { BUTTON_GHOST } from '../../lib/classes'
import { formatTimestamp } from '../../lib/notifications'

export default function SystemUpdates() {
  const { currentUser } = useAuth()
  const { updates, setUpdateRead, markAllUpdatesRead } = useNotifications()
  const visible = updates.filter((item) => audienceMatches(currentUser, item.audience))
  const hasUnread = visible.some((item) => !item.read)
  const sorted = [...visible].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  return (
    <>
      <PageHeader
        eyebrow="Notifications"
        title="System Updates"
        description="Product news, Pianoland announcements and account notices."
        actions={
          <button type="button" onClick={markAllUpdatesRead} disabled={!hasUnread} className={BUTTON_GHOST}>
            <Check className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Mark All as Read
          </button>
        }
      />

      <ul className="glass flex flex-col divide-y divide-white/10 overflow-hidden rounded-2xl">
        {sorted.map((item) => (
          <li key={item.id} className="flex items-start gap-4 p-5">
            <span
              className={`mt-2 h-2 w-2 shrink-0 rounded-full ${item.read ? 'bg-transparent' : 'bg-white'}`}
              aria-label={item.read ? 'Read' : 'Unread'}
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className={`text-sm ${item.read ? 'text-zinc-300' : 'font-semibold text-white'}`}>{item.title}</h3>
                <span className="rounded-full border border-white/15 px-2 py-0.5 text-[11px] text-zinc-400">{item.category}</span>
              </div>
              <p className="mt-1 text-sm text-zinc-400">{item.body}</p>
              <p className="mt-2 text-xs text-zinc-500">
                From {item.sender ?? 'B.Y.O.M'} · {formatTimestamp(item.createdAt)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUpdateRead(item.id, !item.read)}
              className="shrink-0 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-300 transition hover:bg-white/[0.06]"
            >
              {item.read ? 'Mark unread' : 'Mark read'}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
