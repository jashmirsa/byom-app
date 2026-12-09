import { Navigate } from 'react-router-dom'
import { DEFAULT_PATH } from '../data/navigation'
import { useAdminAccess } from '../hooks/useAdminAccess'

export default function CommandCenterGate({ children }) {
  const { isCommandCenterAllowed } = useAdminAccess()
  return isCommandCenterAllowed ? children : <Navigate to={DEFAULT_PATH} replace />
}
