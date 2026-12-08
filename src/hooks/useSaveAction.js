import { useCallback, useEffect, useState } from 'react'
import { useToast } from '../context/ToastContext'

// Runs an async save and reports Saving, Saved or error. The save must return { ok, error }.
export function useSaveAction(save, dirty) {
  const { notify } = useToast()
  const [status, setStatus] = useState('idle')

  // Any new edit after a successful save goes back to the unsaved state.
  useEffect(() => {
    if (dirty) setStatus((current) => (current === 'saved' ? 'idle' : current))
  }, [dirty])

  const run = useCallback(async () => {
    setStatus('saving')
    const result = await save()
    if (result?.ok === false) {
      setStatus('error')
      notify(result.error || 'The changes could not be saved.', 'error')
      return false
    }
    setStatus('saved')
    notify('Changes saved')
    return true
  }, [save, notify])

  return { status, run }
}
