import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { STATUSES } from '../lib/auth'
import AccessNotice from '../pages/auth/AccessNotice'

// Guards the app shell. Signed-out visitors go to /login; pending or suspended accounts see AccessNotice.
export default function RequireAuth({ children }) {
  const { currentUser, logout, authReady } = useAuth()
  const location = useLocation()

  // Wait for the session to resolve so a signed-in user is not sent to /login on reload.
  if (!authReady) {
    return null
  }
  if (!currentUser) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  if (currentUser.status !== STATUSES.APPROVED) {
    return <AccessNotice user={currentUser} onSignOut={logout} />
  }
  return children
}
