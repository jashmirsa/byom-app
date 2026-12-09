import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { ADMIN_DEFAULT_PATH, DEFAULT_PATH, WORKSPACES } from '../data/navigation'

// Admin tools render only for admins while the admin workspace is active.
export function AdminOnly({ children }) {
  const { isAdmin, activeWorkspace } = useAuth()
  if (!isAdmin || activeWorkspace !== WORKSPACES.ADMIN) return <Navigate to={DEFAULT_PATH} replace />
  return children
}

// Personal pages redirect while the admin workspace is active.
export function PersonalOnly({ children, allowAdminWorkspace = false }) {
  const { activeWorkspace } = useAuth()
  if (activeWorkspace === WORKSPACES.ADMIN && !allowAdminWorkspace) return <Navigate to={ADMIN_DEFAULT_PATH} replace />
  return children
}
