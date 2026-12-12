import { useMemo, useState } from 'react'
import { CheckCircle2, Lock } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { usePluginAccess } from './usePluginAccess'

const SMALL_BUTTON = 'rounded-lg border border-white/10 px-2.5 py-1 text-xs text-zinc-200 transition hover:bg-white/[0.06] disabled:opacity-40'

export default function PluginUserAccessPanel() {
  const { users } = useAuth()
  const { plugins, loading, busyKey, isUnlocked, toggle } = usePluginAccess()
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return users
    return users.filter((user) =>
      [user.brandKit?.displayName, user.brandKit?.username, user.email].some((field) => (field ?? '').toLowerCase().includes(needle)),
    )
  }, [users, query])

  return (
    <section className="glass rounded-2xl p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-white">User access</h2>
          <p className="text-xs text-zinc-400">Master unlock a plugin for any signed-up user without a serial key. Revoke removes their access.</p>
        </div>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search name or email"
          aria-label="Search users"
          className="w-full rounded-xl border border-white/20 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-white/50 sm:max-w-xs"
        />
      </div>

      {loading && <p className="text-sm text-zinc-400">Loading access…</p>}
      {!loading && plugins.length === 0 && <p className="text-sm text-zinc-400">Upload a plugin to manage user access.</p>}

      {!loading && plugins.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs tracking-wide text-zinc-400 uppercase">
              <tr>
                <th className="px-3 py-2 font-medium">User</th>
                {plugins.map((plugin) => (
                  <th key={plugin.id} className="px-3 py-2 text-right font-medium">
                    {plugin.manifest_json?.name ?? plugin.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filtered.map((user) => (
                <tr key={user.id}>
                  <td className="px-3 py-3">
                    <p className="font-medium text-white">{user.brandKit?.displayName ?? user.email}</p>
                    <p className="text-xs text-zinc-400">{user.email}</p>
                  </td>
                  {plugins.map((plugin) => {
                    const unlocked = isUnlocked(user.id, plugin.id)
                    const busy = busyKey === `${user.id}:${plugin.id}`
                    const name = plugin.manifest_json?.name ?? plugin.name
                    return (
                      <td key={plugin.id} className="px-3 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => toggle(user.id, plugin)}
                          disabled={busy}
                          aria-pressed={unlocked}
                          aria-label={`${unlocked ? 'Revoke' : 'Master unlock'} ${name} for ${user.email}`}
                          className={
                            unlocked
                              ? 'inline-flex items-center gap-1.5 rounded-lg border border-emerald-300/40 bg-emerald-400/10 px-2.5 py-1 text-xs text-emerald-200 transition hover:bg-emerald-400/20 disabled:opacity-40'
                              : `${SMALL_BUTTON} inline-flex items-center gap-1.5`
                          }
                        >
                          {unlocked ? (
                            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          ) : (
                            <Lock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          )}
                          {busy ? 'Saving…' : unlocked ? 'Revoke' : 'Master Unlock'}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={plugins.length + 1} className="px-3 py-6 text-center text-sm text-zinc-400">
                    No users match that search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
