import { useEffect, useState } from 'react'
import { deletePressFolder, fetchPressFolders } from '../lib/pressFolders'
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

  const removeFolder = async (folderId) => {
    try {
      const result = await deletePressFolder(folderId, userId)
      if (result.error) return result
      return result
    } catch (err) {
      logError('delete press folder', err)
      return { error: err.message || 'Failed to delete folder.' }
    } finally {
      // Keep the hook's folder list current even when the database rejects the delete.
      if (userId) await refetch()
    }
  }

  useEffect(() => {
    refetch()
  }, [userId])

  return { folders, loading, error, refetch, removeFolder }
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
