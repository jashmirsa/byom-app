import PageHeader from '../../components/PageHeader'

export default function Deliverables() {
  return (
    <>
      <PageHeader
        eyebrow="Brand Deals"
        title="Deliverables & Deadlines"
        description="Track content deliverables and campaign deadlines at a glance."
      />
      <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center">
        <p className="text-zinc-400">No pending deliverables.</p>
        <p className="text-sm text-zinc-500 mt-2">Your upcoming deliverables and deadlines will appear here.</p>
      </div>
    </>
  )
}
