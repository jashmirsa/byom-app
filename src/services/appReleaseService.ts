import { supabase } from '../lib/supabase'

export type AppRelease = {
  id: string
  version_tag: string
  windows_url: string
  android_url: string
  windows_file_size: string
  android_file_size: string
  release_notes: string[]
}

export const DEFAULT_APP_RELEASE: AppRelease = {
  id: 'byom',
  version_tag: 'v1.0.0-beta',
  windows_url: '',
  android_url: '',
  windows_file_size: '',
  android_file_size: '',
  release_notes: ['Initial BYOM desktop and tablet beta release.'],
}

export async function getAppRelease(): Promise<AppRelease> {
  const { data, error } = await supabase.from('app_releases')
    .select('id, version_tag, windows_url, android_url, windows_file_size, android_file_size, release_notes')
    .eq('id', 'byom')
    .maybeSingle()
  if (error) throw error
  return data ? { ...DEFAULT_APP_RELEASE, ...data } : DEFAULT_APP_RELEASE
}
