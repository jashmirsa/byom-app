import { createClient } from '@supabase/supabase-js'

// The env value may include the REST path; supabase-js needs only the project origin.
export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL ?? '')
  .replace(/\/rest\/v1\/?$/, '')
  .replace(/\/$/, '')
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

// Non-persisted client so Admin-created sign-ups never replace the active Admin session.
export const supabaseAdminClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, storageKey: 'byom-admin-create-user' },
})
