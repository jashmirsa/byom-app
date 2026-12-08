import PageHeader from '../../components/PageHeader'

export default function ActiveCampaigns() {
  return (
    <>
      <PageHeader
        eyebrow="Brand Deals"
        title="Active Campaigns"
        description="View and manage your active brand campaigns and deliverables."
      />
      <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center">
        <p className="text-zinc-400">No active campaigns yet.</p>
        <p className="text-sm text-zinc-500 mt-2">When brands book you, your campaigns will appear here.</p>
      </div>
    </>
  )
}
