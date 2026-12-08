import { useEffect, useState } from 'react'
import { Check, ChevronDown, ChevronUp, Copy, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react'
import GlassCard from '../../components/GlassCard'
import PageHeader from '../../components/PageHeader'
import SaveChangesButton from '../../components/SaveChangesButton'
import { useAccount } from '../../context/AccountContext'
import { useToast } from '../../context/ToastContext'
import { useSaveAction } from '../../hooks/useSaveAction'
import { linkCategories } from '../../data/mockData'

const EMPTY_FORM = { label: '', url: '', category: linkCategories[0] }

const inputClass =
  'w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none transition focus:border-white/30 focus:bg-white/[0.07]'

export default function ImportantLinks() {
  const { importantLinks, addImportantLink, updateImportantLink, deleteImportantLink, moveImportantLink, saveImportantLinks } =
    useAccount()
  const { notify } = useToast()
  const links = importantLinks ?? []
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [copiedId, setCopiedId] = useState(null)
  const explicitSave = useSaveAction(
    () =>
      importantLinks
        ? saveImportantLinks(importantLinks)
        : { ok: false, error: 'Your links are still loading.' },
    false,
  )

  useEffect(() => {
    if (!copiedId) return undefined
    const timer = setTimeout(() => setCopiedId(null), 1500)
    return () => clearTimeout(timer)
  }, [copiedId])

  const resetForm = () => {
    setForm(EMPTY_FORM)
    setEditingId(null)
    setError('')
  }

  const startEdit = (link) => {
    setEditingId(link.id)
    setForm({ label: link.label, url: link.url, category: link.category })
    setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const label = form.label.trim()
    let url = form.url.trim()

    if (!label || !url) {
      setError('Add a label and a URL.')
      return
    }
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`
    try {
      new URL(url)
    } catch {
      setError('That URL does not look valid.')
      return
    }

    const draft = { label, url, category: form.category }
    const result = editingId
      ? await updateImportantLink(editingId, draft)
      : await addImportantLink(draft)
    if (!result.ok) {
      notify(result.error, 'error')
      return
    }
    notify('Saved', 'success')
    resetForm()
  }

  const handleCopy = async (link) => {
    try {
      await navigator.clipboard.writeText(link.url)
      setCopiedId(link.id)
    } catch {
      setError('Copy failed. Open the link and copy it from there.')
    }
  }

  const handleDelete = async (id) => {
    const result = await deleteImportantLink(id)
    if (!result.ok) {
      notify(result.error, 'error')
      return
    }
    notify('Saved', 'success')
    if (editingId === id) resetForm()
  }

  const handleMove = async (id, offset) => {
    const result = await moveImportantLink(id, offset)
    if (!result.ok) {
      notify(result.error, 'error')
      return
    }
    notify('Order saved', 'success')
  }

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title="Important Links"
        description="Keep your booking email, press kit, rider and payment links one tap away."
        actions={<SaveChangesButton status={explicitSave.status} dirty={false} onClick={explicitSave.run} />}
      />

      <GlassCard className="mb-6">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1.4fr_0.9fr_auto]">
          <label className="sr-only" htmlFor="link-label">
            Link label
          </label>
          <input
            id="link-label"
            className={inputClass}
            placeholder="Label, e.g. Press kit"
            value={form.label}
            onChange={(event) => setForm({ ...form, label: event.target.value })}
          />
          <label className="sr-only" htmlFor="link-url">
            Link URL
          </label>
          <input
            id="link-url"
            className={inputClass}
            placeholder="https://"
            value={form.url}
            onChange={(event) => setForm({ ...form, url: event.target.value })}
          />
          <label className="sr-only" htmlFor="link-category">
            Category
          </label>
          <select
            id="link-category"
            className={`${inputClass} [&>option]:bg-zinc-900`}
            value={form.category}
            onChange={(event) => setForm({ ...form, category: event.target.value })}
          >
            {linkCategories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/15"
            >
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              {editingId ? 'Update link' : 'Add link'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-zinc-300 transition hover:bg-white/10 hover:text-white"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
        {error && (
          <p role="alert" className="mt-3 text-xs text-zinc-300">
            {error}
          </p>
        )}
      </GlassCard>

      {importantLinks === null ? (
        <GlassCard className="py-14 text-center">
          <p className="text-sm text-zinc-400">Loading your links...</p>
        </GlassCard>
      ) : links.length === 0 ? (
        <GlassCard className="py-14 text-center">
          <p className="text-sm text-white">Your vault is empty</p>
          <p className="mt-1 text-xs text-zinc-400">Add a link above to keep it handy.</p>
        </GlassCard>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {links.map((link, index) => (
            <li key={link.id}>
              <GlassCard className="flex h-full flex-col gap-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{link.label}</p>
                    <p className="mt-1 truncate text-xs text-zinc-400">{link.url}</p>
                  </div>
                  <span className="shrink-0 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] text-zinc-300">
                    {link.category}
                  </span>
                </div>

                <div className="mt-auto flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleMove(link.id, -1)}
                    disabled={index === 0}
                    aria-label={`Move ${link.label} up`}
                    className="flex items-center justify-center rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-zinc-400 transition hover:bg-white/10 hover:text-white disabled:opacity-30 disabled:hover:bg-white/5"
                  >
                    <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(link.id, 1)}
                    disabled={index === links.length - 1}
                    aria-label={`Move ${link.label} down`}
                    className="flex items-center justify-center rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-zinc-400 transition hover:bg-white/10 hover:text-white disabled:opacity-30 disabled:hover:bg-white/5"
                  >
                    <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(link)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-200 transition hover:bg-white/10 hover:text-white"
                  >
                    {copiedId === link.id ? (
                      <Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    {copiedId === link.id ? 'Copied' : 'Copy'}
                  </button>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-200 transition hover:bg-white/10 hover:text-white"
                  >
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Open
                  </a>
                  <button
                    type="button"
                    onClick={() => startEdit(link)}
                    aria-label={`Edit ${link.label}`}
                    className="flex items-center justify-center rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(link.id)}
                    aria-label={`Delete ${link.label}`}
                    className="flex items-center justify-center rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              </GlassCard>
            </li>
          ))}
        </ul>
      )}

      <div className="sticky bottom-4 mt-6 flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-white/10 bg-[#09090B]/90 p-4 backdrop-blur">
        <p className="mr-auto text-xs text-zinc-400">Links save as you add, edit, delete or reorder them. Save Changes re-confirms the full list.</p>
        <SaveChangesButton status={explicitSave.status} dirty={true} onClick={explicitSave.run} />
      </div>
    </>
  )
}
