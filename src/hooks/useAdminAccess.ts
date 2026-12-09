import { useAuth } from '../context/AuthContext'
import { isNativeApp } from '../utils/platform'

// AuthContext hydrates profiles from Supabase and derives isAdmin from profiles.role.
// Reuse that source so web admin behavior and native admin authorization stay aligned.
export function useAdminAccess() {
  const { isAdmin } = useAuth()
  const isCommandCenterAllowed = isAdmin && isNativeApp

  return { isAdmin, isCommandCenterAllowed }
}
