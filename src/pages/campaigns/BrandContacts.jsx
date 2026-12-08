import PageHeader from '../../components/PageHeader'

export default function BrandContacts() {
  return (
    <>
      <PageHeader
        eyebrow="Brand Deals"
        title="Brand & Agency Contacts"
        description="Manage brands and agencies you work with."
      />
      <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center">
        <p className="text-zinc-400">No brand contacts yet.</p>
        <p className="text-sm text-zinc-500 mt-2">Start by adding brands and agencies you've worked with.</p>
      </div>
    </>
  )
}
