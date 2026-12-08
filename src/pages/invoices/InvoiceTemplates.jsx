import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Copy, LayoutTemplate, Pencil, Plus, Star, Trash2 } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import GlassCard from '../../components/GlassCard'
import TemplateEditorModal from '../../components/TemplateEditorModal'
import { TemplateThumbnail } from '../../components/InvoicePreview'
import { useInvoices } from '../../context/InvoiceContext'
import { useToast } from '../../context/ToastContext'
import { ACCENT_LABELS, ALIGN_LABELS } from '../../lib/invoices'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'

const ICON_BUTTON = 'rounded-full border border-white/10 p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white'

export default function InvoiceTemplates() {
  const { templates, defaultTemplateId, duplicateTemplate, deleteTemplate, setDefaultTemplate } = useInvoices()
  const { notify } = useToast()
  // null = closed, 'new' = create, otherwise a template object to edit.
  const [editing, setEditing] = useState(null)

  return (
    <>
      <PageHeader
        eyebrow="Invoices"
        title="Invoice Templates"
        description="Reusable layouts for your invoices. Built-in templates can be edited but not deleted."
        actions={
          <button type="button" onClick={() => setEditing('new')} className={BUTTON_PRIMARY}>
            <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            New template
          </button>
        }
      />

      <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {templates.map((template) => {
          const isDefault = template.id === defaultTemplateId
          return (
            <li key={template.id}>
              <GlassCard className="flex h-full flex-col gap-4 p-5">
                <TemplateThumbnail template={template} />
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-white">{template.name}</h3>
                    {isDefault && (
                      <span className="rounded-full border border-white/30 bg-white/10 px-2 py-0.5 text-[11px] text-white">Default</span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400">
                    {ACCENT_LABELS[template.accent]} · {ALIGN_LABELS[template.headerAlign]} header
                    {template.builtIn ? ' · Built-in' : ''}
                  </p>
                </div>
                <div className="mt-auto flex flex-wrap items-center gap-2">
                  <Link to={`/invoices/create?template=${template.id}`} className={BUTTON_GHOST}>
                    Use template
                  </Link>
                  <button type="button" onClick={() => setEditing(template)} aria-label={`Edit ${template.name}`} className={ICON_BUTTON}>
                    <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const copy = duplicateTemplate(template.id)
                      if (copy) notify(`Created ${copy.name}.`)
                    }}
                    aria-label={`Duplicate ${template.name}`}
                    className={ICON_BUTTON}
                  >
                    <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={isDefault}
                    onClick={() => {
                      setDefaultTemplate(template.id)
                      notify(`${template.name} is now the default.`)
                    }}
                    aria-label={`Set ${template.name} as default`}
                    className={`${ICON_BUTTON} disabled:opacity-40`}
                  >
                    <Star className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  {!template.builtIn && (
                    <button
                      type="button"
                      onClick={() => {
                        deleteTemplate(template.id)
                        notify(`${template.name} deleted.`)
                      }}
                      aria-label={`Delete ${template.name}`}
                      className={ICON_BUTTON}
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </GlassCard>
            </li>
          )
        })}
      </ul>

      {templates.length === 0 && (
        <GlassCard className="flex flex-col items-center gap-3 p-10 text-center">
          <LayoutTemplate className="h-6 w-6 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
          <p className="text-sm text-zinc-400">No templates yet. Create one to get started.</p>
        </GlassCard>
      )}

      {editing && (
        <TemplateEditorModal template={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
      )}
    </>
  )
}
