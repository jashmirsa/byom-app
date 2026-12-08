import { useState } from 'react'
import Modal from './Modal'
import TextField from './TextField'
import Segmented from './Segmented'
import { TemplateThumbnail } from './InvoicePreview'
import { ACCENT_LABELS, ALIGN_LABELS } from '../lib/invoices'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../lib/classes'
import { useInvoices } from '../context/InvoiceContext'
import { useToast } from '../context/ToastContext'

const ACCENT_OPTIONS = Object.entries(ACCENT_LABELS).map(([value, label]) => ({ value, label }))
const ALIGN_OPTIONS = Object.entries(ALIGN_LABELS).map(([value, label]) => ({ value, label }))

const TOGGLES = [
  ['showLogo', 'Show logo'],
  ['showBanking', 'Show banking block'],
  ['showTax', 'Show VAT number'],
  ['showNotes', 'Show notes'],
]

// Creates a new template or edits an existing one. Built-in templates are editable but not deletable.
export default function TemplateEditorModal({ template, onClose }) {
  const { createTemplate, updateTemplate } = useInvoices()
  const { notify } = useToast()
  const isEdit = Boolean(template)
  const [draft, setDraft] = useState(() => ({
    name: template?.name ?? '',
    accent: template?.accent ?? 'dark',
    headerAlign: template?.headerAlign ?? 'left',
    showLogo: template?.showLogo ?? true,
    showBanking: template?.showBanking ?? true,
    showTax: template?.showTax ?? false,
    showNotes: template?.showNotes ?? true,
    footerMessage: template?.footerMessage ?? '',
  }))
  const [error, setError] = useState('')

  const patch = (fields) => setDraft((current) => ({ ...current, ...fields }))

  const handleSave = () => {
    if (!draft.name.trim()) {
      setError('Give the template a name.')
      return
    }
    const fields = { ...draft, name: draft.name.trim(), footerMessage: draft.footerMessage.trim() }
    if (isEdit) updateTemplate(template.id, fields)
    else createTemplate(fields)
    notify(isEdit ? 'Template updated.' : 'Template created.', 'success')
    onClose()
  }

  return (
    <Modal title={isEdit ? 'Edit template' : 'New template'} onClose={onClose}>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,220px)]">
        <div className="flex flex-col gap-4">
          <TextField
            label="Template name"
            value={draft.name}
            onChange={(event) => {
              setError('')
              patch({ name: event.target.value })
            }}
            error={error}
            wide
          />
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-zinc-400">Colour style</span>
            <Segmented label="Colour style" options={ACCENT_OPTIONS} value={draft.accent} onChange={(accent) => patch({ accent })} />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-zinc-400">Header alignment</span>
            <Segmented label="Header alignment" options={ALIGN_OPTIONS} value={draft.headerAlign} onChange={(headerAlign) => patch({ headerAlign })} />
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-xs font-medium text-zinc-400">Sections</legend>
            {TOGGLES.map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-3 text-sm text-zinc-200">
                {label}
                <input
                  type="checkbox"
                  checked={draft[key]}
                  onChange={(event) => patch({ [key]: event.target.checked })}
                  className="h-4 w-4 accent-white"
                />
              </label>
            ))}
          </fieldset>
          <TextField
            label="Footer message"
            value={draft.footerMessage}
            onChange={(event) => patch({ footerMessage: event.target.value })}
            rows={2}
            placeholder="Shown at the bottom of every invoice"
            wide
          />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className={BUTTON_GHOST}>
              Cancel
            </button>
            <button type="button" onClick={handleSave} className={BUTTON_PRIMARY}>
              Save template
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-zinc-400">Preview</span>
          <TemplateThumbnail template={draft} />
        </div>
      </div>
    </Modal>
  )
}
