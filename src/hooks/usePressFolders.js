import { useEffect, useState } from 'react'
import { fetchPressFolders } from '../lib/pressFolders'
import { logError } from '../lib/sync'

/**
 * Hook to fetch and manage press folders for the current user.
 * @param {string} userId - The user's ID
 * @returns {Object} { folders, loading, error, refetch }
 */
export function usePressFolders(userId) {
  const [folders, setFolders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const refetch = async () => {
    if (!userId) {
      setFolders([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const data = await fetchPressFolders(userId)
      setFolders(data)
    } catch (err) {
      logError('fetch press folders', err)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refetch()
  }, [userId])

  return { folders, loading, error, refetch }
}

/**
 * Hook to fetch public press folders for a user.
 * @param {string} userId - The user's ID
 * @returns {Object} { folders, loading, error }
 */
export function usePublicPressFolders(userId) {
  const [folders, setFolders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!userId) {
      setFolders([])
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setError(null)

    ;(async () => {
      try {
        const { fetchPublicPressFolders } = await import('../lib/pressFolders')
        const data = await fetchPublicPressFolders(userId)
        if (!cancelled) {
          setFolders(data)
        }
      } catch (err) {
        if (!cancelled) {
          logError('fetch public press folders', err)
          setError(err.message)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [userId])

  return { folders, loading, error }
}
