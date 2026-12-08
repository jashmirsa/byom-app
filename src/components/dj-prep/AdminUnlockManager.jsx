import { useState, useEffect } from 'react'
import { Search, X, ChevronDown } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useDjPlugin } from '../../context/DjPluginContext'
import { logError } from '../../lib/sync'

export default function AdminUnlockManager({ onClose }) {
  const { updatePluginStatus } = useDjPlugin()
  const [searchQuery, setSearchQuery] = useState('')
  const [users, setUsers] = useState([])
  const [userPlugins, setUserPlugins] = useState({})
  const [loading, setLoading] = useState(false)
  const [updating, setUpdating] = useState({})

  // Fetch all users
  useEffect(() => {
    const fetchUsers = async () => {
      setLoading(true)
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, display_name, username, email, created_at')
          .order('created_at', { ascending: false })

        if (error) {
          logError('fetch users for admin', error)
          return
        }

        setUsers(data || [])

        // Fetch plugin status for all users
        const { data: plugins, error: pluginError } = await supabase
          .from('user_plugins')
          .select('*')

        if (pluginError) {
          logError('fetch plugin statuses', pluginError)
          return
        }

        const pluginMap = {}
        plugins?.forEach((p) => {
          pluginMap[p.user_id] = p
        })
        setUserPlugins(pluginMap)
      } finally {
        setLoading(false)
      }
    }

    fetchUsers()
  }, [])

  // Filter users by search
  const filteredUsers = users.filter(
    (user) =>
      user.display_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.username?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email?.toLowerCase().includes(searchQuery.toLowerCase()),
  )

  // Toggle plugin unlock
  const handleToggleUnlock = async (userId, currentStatus) => {
    setUpdating((prev) => ({ ...prev, [userId]: true }))
    const result = await updatePluginStatus(userId, !currentStatus)
    if (result.ok) {
      setUserPlugins((prev) => ({
        ...prev,
        [userId]: { ...prev[userId], dj_prep_unlocked: !currentStatus },
      }))
    }
    setUpdating((prev) => ({ ...prev, [userId]: false }))
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-sm">
      {/* Drawer */}
      <div className="glass w-full border-t border-white/10 sm:max-w-2xl sm:border-l sm:border-t-0">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/5 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-white">DJ Prep Plugin Manager</h2>
            <p className="mt-1 text-xs text-zinc-400">Grant or revoke access to users</p>
          </div>
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 transition hover:bg-white/10"
          >
            <X className="h-5 w-5 text-zinc-300" strokeWidth={2} />
          </button>
        </div>

        {/* Search */}
        <div className="border-b border-white/5 px-6 py-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" strokeWidth={2} />
            <input
              type="text"
              placeholder="Search by name, username, or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-white/5 pl-10 pr-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-accent/50 focus:bg-white/10"
            />
          </div>
        </div>

        {/* User List */}
        <div className="max-h-[60vh] overflow-y-auto">
          {loading ? (
            <div className="px-6 py-8 text-center text-sm text-zinc-400">Loading users...</div>
          ) : filteredUsers.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-zinc-400">No users found</div>
          ) : (
            <div className="divide-y divide-white/5">
              {filteredUsers.map((user) => {
                const plugin = userPlugins[user.id]
                const isUnlocked = plugin?.dj_prep_unlocked ?? false
                const isLoading = updating[user.id]

                return (
                  <div key={user.id} className="flex items-center justify-between px-6 py-4 transition hover:bg-white/5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-white">{user.display_name}</p>
                      <p className="text-xs text-zinc-500">@{user.username}</p>
                      <p className="mt-1 text-xs text-zinc-600">{user.email}</p>
                    </div>

                    <button
                      onClick={() => handleToggleUnlock(user.id, isUnlocked)}
                      disabled={isLoading}
                      className={`ml-4 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition ${
                        isUnlocked
                          ? 'border border-accent/50 bg-accent/20 text-accent hover:bg-accent/30'
                          : 'border border-white/10 bg-white/5 text-zinc-400 hover:bg-white/10'
                      } ${isLoading ? 'opacity-50' : ''}`}
                    >
                      {isLoading ? (
                        <>
                          <div className="h-3 w-3 animate-spin rounded-full border border-white/30 border-t-white" />
                          <span>Updating...</span>
                        </>
                      ) : (
                        <>
                          <span>{isUnlocked ? 'Unlocked' : 'Locked'}</span>
                          <ChevronDown className="h-3.5 w-3.5" strokeWidth={2} />
                        </>
                      )}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
