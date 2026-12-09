import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { DEFAULT_HOMEPAGE, HOMEPAGE_TABLE, fetchHomepageSettings } from '../lib/homepageSettings'

export default function useHomepageSettings() {
  const [settings, setSettings] = useState(DEFAULT_HOMEPAGE)
  const [loaded, setLoaded] = useState(false)

  const reload = useCallback(async () => {
    try {
      setSettings(await fetchHomepageSettings())
    } catch {
      setSettings(DEFAULT_HOMEPAGE)
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    reload()
    const channel = supabase
      .channel('homepage-settings')
      .on('postgres_changes', { event: '*', schema: 'public', table: HOMEPAGE_TABLE }, reload)
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [reload])

  return { settings, loaded, reload }
}
