import { useCallback, useEffect, useState } from 'react'
import { useToast } from '../../context/ToastContext'
import { fetchAccessByUser, fetchPlugins, grantPluginAccess, revokePluginAccess } from '../../lib/plugins'

// Shared master-unlock state for admin screens. Coming-soon cards have no bundle yet, so they are not grantable.
export function usePluginAccess() {
  const { notify } = useToast()
  const [plugins, setPlugins] = useState([])
  const [access, setAccess] = useState({})
  const [loading, setLoading] = useState(true)
  const [busyKey, setBusyKey] = useState('')

  const reload = useCallback(async () => {
    try {
      const grantable = (await fetchPlugins()).filter((plugin) => plugin.release_status !== 'coming_soon')
      setPlugins(grantable)
      setAccess(await fetchAccessByUser(grantable.map((plugin) => plugin.id)))
    } catch (error) {
      notify(error.message || 'Plugin access could not be loaded.', 'error')
    } finally {
      setLoading(false)
    }
  }, [notify])

  useEffect(() => {
    reload()
  }, [reload])

  const isUnlocked = useCallback((userId, pluginId) => access[userId]?.[pluginId]?.status === 'active', [access])

  const toggle = async (userId, plugin) => {
    const name = plugin.manifest_json?.name ?? plugin.name
    const unlocked = isUnlocked(userId, plugin.id)
    setBusyKey(`${userId}:${plugin.id}`)
    try {
      if (unlocked) {
        await revokePluginAccess(userId, plugin.id)
        notify(`${name} access revoked`, 'info')
      } else {
        await grantPluginAccess(userId, plugin.id)
        notify(`${name} unlocked for this user`)
      }
      setAccess(await fetchAccessByUser(plugins.map((item) => item.id)))
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setBusyKey('')
    }
  }

  return { plugins, loading, busyKey, isUnlocked, toggle }
}
