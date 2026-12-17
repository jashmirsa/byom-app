import { EmptyState } from '../components/TicketBroUi'

// Sections that ship in a later phase. Shown instead of dead buttons.
export default function PlaceholderTab({ label }) {
  return (
    <EmptyState
      title={`${label} is coming soon`}
      description="This section is part of the next TicketBro release. Your event data is saved and will be available here."
    />
  )
}
