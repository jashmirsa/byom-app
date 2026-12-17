import { Navigate, Route, Routes } from 'react-router-dom'
import EventWorkspace from './EventWorkspace'

// Inner router mounted at /ticketbro/events/*. Paths are relative to /ticketbro/events.
export default function TicketBroRoutes() {
  return (
    <Routes>
      <Route path=":eventId" element={<Navigate to="overview" replace />} />
      <Route path=":eventId/:tab/issue" element={<EventWorkspace issueView />} />
      <Route path=":eventId/:tab" element={<EventWorkspace />} />
      <Route path="*" element={<Navigate to="/ticketbro" replace />} />
    </Routes>
  )
}
