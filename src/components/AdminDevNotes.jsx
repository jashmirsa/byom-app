import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useAdminProfile } from '../context/AdminProfileContext'
import { DEV_NOTE_CATEGORIES } from '../lib/adminProfile'
import { FIELD_INPUT } from '../lib/classes'

const CATEGORY_ORDER = ['fix', 'update', 'note']

const PILL_STYLE = {
  fix: 'border-rose-400/40 text-rose-200',
  update: 'border-sky-400/40 text-sky-200',
  note: 'border-white/20 text-zinc-200',
}

// Admin dev checklist: add notes, fixes or updates, tick them off, or delete them. Persisted to app_settings.
export default function AdminDevNotes() {
  const { devNotes, addDevNote, toggleDevNote, deleteDevNote } = useAdminProfile()
  const [text, setText] = useState('')
  const [category, setCategory] = useState('note')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const cycleCategory = () => {
    setCategory((current) => CATEGORY_ORDER[(CATEGORY_ORDER.indexOf(current) + 1) % CATEGORY_ORDER.length])
  }

  const run = async (action, failure) => {
    const ok = await action()
    setError(ok ? '' : failure)
    return ok
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!text.trim() || saving) return
    setSaving(true)
    const ok = await run(() => addDevNote(text, category), 'Could not save the note.')
    setSaving(false)
    if (ok) setText('')
  }

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={200}
          placeholder="+ Add note, fix, or update..."
          aria-label="New dev note"
          className={`${FIELD_INPUT} min-w-0 flex-1 py-1.5 text-xs`}
        />
        <button
          type="button"
          onClick={cycleCategory}
          aria-label={`Category ${DEV_NOTE_CATEGORIES[category]}, click to change`}
          className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition hover:bg-white/[0.06] ${PILL_STYLE[category]}`}
        >
          {DEV_NOTE_CATEGORIES[category]}
        </button>
        <button
          type="submit"
          disabled={!text.trim() || saving}
          className="shrink-0 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-zinc-200 transition hover:bg-white/[0.06] disabled:opacity-40"
        >
          Add
        </button>
      </form>

      {error && (
        <p role="alert" className="text-xs text-rose-300">
          {error}
        </p>
      )}

      <ul className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
        {devNotes.length === 0 && <li className="py-6 text-center text-xs text-zinc-500">No notes yet.</li>}
        {devNotes.map((note) => (
          <li
            key={note.id}
            className="flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2"
          >
            <input
              type="checkbox"
              checked={note.done}
              onChange={() => run(() => toggleDevNote(note.id), 'Could not update the note.')}
              aria-label={note.done ? 'Mark as not done' : 'Mark as done'}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 cursor-pointer"
            />
            <span className={`shrink-0 rounded-full border px-2 py-px text-[10px] ${PILL_STYLE[note.category]}`}>
              {DEV_NOTE_CATEGORIES[note.category]}
            </span>
            <span
              className={`min-w-0 flex-1 break-words text-xs ${note.done ? 'text-zinc-500 line-through' : 'text-zinc-200'}`}
            >
              {note.text}
            </span>
            <button
              type="button"
              onClick={() => run(() => deleteDevNote(note.id), 'Could not delete the note.')}
              aria-label="Delete note"
              className="shrink-0 rounded-md p-1 text-zinc-500 transition hover:bg-white/[0.06] hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
