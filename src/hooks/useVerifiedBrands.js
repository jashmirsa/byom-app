import { useCallback, useEffect, useState } from 'react'
import { logError } from '../lib/sync'
import { fetchVerifiedBrands } from '../lib/verifiedBrands'

// Loads the shared directory. Status is 'loading', 'ready' or 'error'.
export function useVerifiedBrands() {
  const [brands, setBrands] = useState([])
  const [status, setStatus] = useState('loading')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    fetchVerifiedBrands()
      .then((list) => {
        if (cancelled) return
        setBrands(list)
        setStatus('ready')
      })
      .catch((error) => {
        if (cancelled) return
        logError('load verified brands', error)
        setStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const reload = useCallback(() => setReloadKey((key) => key + 1), [])

  return { brands, status, reload }
}
