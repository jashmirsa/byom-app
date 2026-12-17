import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { ExternalLink, Plus } from 'lucide-react'
import { fetchEvent } from '../../lib/ticketbro/data'
import TicketBroSidebar, { TICKETBRO_TABS } from './TicketBroSidebar'
import OverviewTab from './tabs/OverviewTab'
import TicketsTab from './tabs/TicketsTab'
import LineupTab from './tabs/LineupTab'
import AffiliatesTab from './tabs/AffiliatesTab'
import PromoCodesPage from './PromoCodesPage'
import PayoutsPage from './PayoutsPage'
import PlaceholderTab from './tabs/PlaceholderTab'
import IssueTicketsView from './issue/IssueTicketsView'
import { BTN_PRIMARY, BTN_SECONDARY, ErrorNote, PageTitle, StatusPill } from './components/TicketBroUi'

// Primary header CTA per tab. Tabs without a CTA show none.
const CTA_BY_TAB = {
  tickets: '+ Add Ticket Tier',
  lineup: '+ Add DJ or Host',
  affiliates: '+ Create Affiliate Link',
  'promo-codes': '+ Create Promo Code',
  payouts: 'Request Fast Payout',
}

const TAB_COMPONENTS = {
  overview: OverviewTab,
  tickets: TicketsTab,
  lineup: LineupTab,
  affiliates: AffiliatesTab,
  'promo-codes': PromoCodesPage,
  payouts: PayoutsPage,
}

export default function EventWorkspace({ issueView = false }) {
  const { eventId, tab } = useParams()
  const [event, setEvent] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(true)
  const [ctaSignal, setCtaSignal] = useState(0)
  const [payoutReady, setPayoutReady] = useState({ tab: null, ready: false })

  const tabMeta = TICKETBRO_TABS.find((item) => item.slug === tab)
  const TabComponent = TAB_COMPONENTS[tab]
  const showIssue = issueView && tab === 'tickets'

  // Stable per tab; the payouts page reports whether a fast payout can be requested.
  const handlePrimaryReady = useCallback(
    (ready) => setPayoutReady((prev) => (prev.tab === tab && prev.ready === ready ? prev : { tab, ready })),
    [tab],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      setEvent(await fetchEvent(eventId))
    } catch (err) {
      setLoadError(err.message)
    } finally {
      setLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    load()
  }, [load])

  if (!tabMeta) return <ErrorNote>That TicketBro section doesn't exist.</ErrorNote>

  const sidebar = <TicketBroSidebar activeEventId={eventId} activeTab={tab} />

  if (loading) {
    return (
      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        {sidebar}
        <p className="text-sm text-[#8A8F98]">Loading event…</p>
      </div>
    )
  }

  if (!event) {
    return (
      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        {sidebar}
        <ErrorNote>{loadError || 'We could not find that event.'}</ErrorNote>
      </div>
    )
  }

  const cta = showIssue ? null : CTA_BY_TAB[tab]
  const publicPath = event.slug ? `/e/${event.slug}` : null

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      {sidebar}
      <section className="min-w-0 space-y-6">
        <PageTitle
          eyebrow={showIssue ? `${tabMeta.label} / Issue` : tabMeta.label}
          title={
            <span className="flex flex-wrap items-center gap-3">
              <span className="truncate">{event.title || 'Untitled event'}</span>
              <StatusPill tone={event.isPublished ? 'live' : 'muted'}>{event.isPublished ? 'Live' : 'Draft'}</StatusPill>
            </span>
          }
          actions={
            <>
              {publicPath && (
                <a href={`${publicPath}?preview=true`} target="_blank" rel="noreferrer" className={BTN_SECONDARY}>
                  Open Preview <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
              {event.isPublished && publicPath ? (
                <a href={publicPath} target="_blank" rel="noreferrer" className={BTN_SECONDARY}>
                  View Public Page <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : (
                <span
                  className={`${BTN_SECONDARY} cursor-not-allowed opacity-50`}
                  title="Publish the event on the Overview tab to get a public page"
                  aria-disabled="true"
                >
                  View Public Page
                </span>
              )}
              {cta && (
                <button
                  type="button"
                  onClick={() => setCtaSignal((n) => n + 1)}
                  disabled={tab === 'payouts' && !(payoutReady.tab === 'payouts' && payoutReady.ready)}
                  title={tab === 'payouts' ? 'Add bank details and have an available balance to request a payout' : undefined}
                  className={BTN_PRIMARY}
                >
                  {tab !== 'payouts' && <Plus className="h-4 w-4" aria-hidden="true" />} {cta.replace(/^\+\s*/, '')}
                </button>
              )}
            </>
          }
        />

        {showIssue ? (
          <IssueTicketsView key={eventId} event={event} />
        ) : TabComponent ? (
          <TabComponent
            key={`${eventId}-${tab}`}
            event={event}
            onEventChange={setEvent}
            ctaSignal={ctaSignal}
            onPrimaryActionReady={handlePrimaryReady}
          />
        ) : (
          <PlaceholderTab label={tabMeta.label} />
        )}
      </section>
    </div>
  )
}
