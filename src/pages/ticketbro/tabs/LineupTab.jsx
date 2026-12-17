import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Mic, Pencil, Plus, Trash2 } from 'lucide-react'
import Modal from '../../../components/Modal'
import DeleteButton from '../../../components/DeleteButton'
import { useAuth } from '../../../context/AuthContext'
import { SOCIAL_LINK_FIELDS } from '../../../lib/brandKit'
import { uploadMediaFile } from '../../../lib/storage'
import { deleteLineupCard, fetchLineup, saveLineupCard, saveLineupOrder } from '../../../lib/ticketbro/data'
import { LINEUP_CONFIRMATIONS, LINEUP_ROLES, normalizeInstagramUrl, reorderList } from '../../../lib/ticketbro/money'
import { BTN_PRIMARY, BTN_SECONDARY, ConfirmTag, EmptyState, ErrorNote, Field, INPUT, LABEL, PANEL, RoleTag } from '../components/TicketBroUi'

const PLATFORM_LABEL = Object.fromEntries(SOCIAL_LINK_FIELDS.map((field) => [field.key, field.label]))

// Turns the organizer's BYOM profile links (an object keyed by platform) into the card's social link list.
function profileSocialLinks(links = {}) {
  return SOCIAL_LINK_FIELDS.filter((field) => links[field.key]?.trim()).map((field) => ({
    platform: field.key,
    url: links[field.key].trim(),
  }))
}

function blankCard() {
  return {
    stageName: '',
    photoUrl: '',
    role: 'Supporting DJ',
    genre: '',
    setStart: '',
    setEnd: '',
    stage: 'Main Stage',
    confirmation: 'Pending',
    instagramUrl: '',
    socialLinks: [],
    sourceProfileId: null,
  }
}

function LineupCardTile({ card, index, onEdit, onDragStart, onDropOn, onDelete }) {
  const time = card.setStart && card.setEnd ? `${card.setStart} – ${card.setEnd}` : card.setStart || 'Set time TBC'
  return (
    <article
      draggable
      onDragStart={() => onDragStart(index)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={() => onDropOn(index)}
      className={`${PANEL} flex flex-col gap-4 p-5`}
    >
      <div className="flex items-start gap-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-black/40 ring-1 ring-white/10">
          {card.photoUrl ? (
            <img src={card.photoUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <Mic className="h-5 w-5 text-zinc-500" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold text-white">{card.stageName || 'Unnamed act'}</p>
          <p className="mt-0.5 truncate text-xs text-[#8A8F98]">{card.genre || 'No genre set'}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <RoleTag role={card.role} />
            <ConfirmTag confirmation={card.confirmation} />
          </div>
        </div>
        <span className="rounded-lg bg-white/[0.05] px-2 py-1 text-xs font-medium text-zinc-400 tabular-nums">#{index + 1}</span>
      </div>

      <div className="space-y-1 text-xs text-[#8A8F98] tabular-nums">
        <p>{time} • {card.stage || 'Stage TBC'}</p>
        {card.socialLinks.length > 0 && (
          <p className="truncate">{card.socialLinks.map((link) => PLATFORM_LABEL[link.platform] ?? link.platform).join(' · ')}</p>
        )}
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
        <button type="button" onClick={() => onEdit(card)} className={`${BTN_SECONDARY} px-3 py-1.5 text-xs`}>
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
        </button>
        <DeleteButton label={`${card.stageName || 'this act'} from the lineup`} onConfirm={() => onDelete(card)} />
      </div>
    </article>
  )
}

function LineupModal({ card, userId, eventId, currentUser, nextSortOrder, onClose, onSaved }) {
  const [form, setForm] = useState(() => (card ? { ...card, socialLinks: card.socialLinks ?? [] } : blankCard()))
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef(null)

  const update = (patch) => setForm((current) => ({ ...current, ...patch }))

  // Copies the organizer's own BYOM artist profile into this card. Only the signed-in profile is available here.
  const importProfile = () => {
    const kit = currentUser?.brandKit
    if (!kit) return
    update({
      stageName: kit.displayName || kit.username || form.stageName,
      photoUrl: kit.profilePicture || form.photoUrl,
      genre: Array.isArray(kit.genres) ? kit.genres.slice(0, 3).join(', ') : form.genre,
      instagramUrl: kit.links?.instagram?.trim() || form.instagramUrl,
      socialLinks: profileSocialLinks(kit.links),
      sourceProfileId: currentUser.id,
    })
  }

  const uploadPhoto = async (files) => {
    const file = files?.[0]
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const url = await uploadMediaFile(file, `ticketbro/${userId}/${eventId}/lineup-${Date.now()}`, { maxDimension: 800 })
      update({ photoUrl: url })
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!form.stageName.trim()) return setError('Add a stage name.')
    const instagramUrl = normalizeInstagramUrl(form.instagramUrl)
    if (instagramUrl === null) return setError('Enter a valid Instagram handle (@name) or instagram.com link.')
    setSaving(true)
    setError('')
    try {
      const saved = await saveLineupCard(userId, eventId, {
        ...form,
        id: card?.id,
        stageName: form.stageName.trim(),
        genre: form.genre.trim(),
        instagramUrl,
        stage: form.stage.trim() || 'Main Stage',
        socialLinks: form.socialLinks.filter((link) => link.url.trim()),
        sortOrder: card?.sortOrder ?? nextSortOrder,
      })
      onSaved(saved, !card)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  const setLink = (index, patch) =>
    update({ socialLinks: form.socialLinks.map((link, i) => (i === index ? { ...link, ...patch } : link)) })

  return (
    <Modal
      title={card ? 'Edit lineup card' : 'Add DJ or Host'}
      onClose={onClose}
      widthClass="max-w-2xl"
      footer={
        <>
          {currentUser?.brandKit && (
            <button type="button" onClick={importProfile} className={`${BTN_SECONDARY} mr-auto`}>
              Import my BYOM profile
            </button>
          )}
          <button type="button" onClick={onClose} className={BTN_SECONDARY}>Cancel</button>
          <button type="submit" form="ticketbro-lineup-form" disabled={saving || uploading} className={BTN_PRIMARY}>
            {saving ? 'Saving…' : 'Save card'}
          </button>
        </>
      }
    >
      <form id="ticketbro-lineup-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="flex items-center gap-4 sm:col-span-2">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-black/40 ring-1 ring-white/10">
            {form.photoUrl ? <img src={form.photoUrl} alt="Profile preview" className="h-full w-full object-cover" /> : <ImagePlus className="h-5 w-5 text-zinc-500" aria-hidden="true" />}
          </div>
          <div>
            <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()} className={BTN_SECONDARY}>
              {uploading ? 'Uploading…' : form.photoUrl ? 'Replace photo' : 'Upload photo'}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => uploadPhoto(e.target.files)} />
          </div>
        </div>

        <Field label="Stage name" className="sm:col-span-2">
          {(id) => <input id={id} className={INPUT} value={form.stageName} onChange={(e) => update({ stageName: e.target.value })} autoFocus />}
        </Field>
        <Field label="Role">
          {(id) => (
            <select id={id} className={INPUT} value={form.role} onChange={(e) => update({ role: e.target.value })}>
              {LINEUP_ROLES.map((role) => <option key={role}>{role}</option>)}
            </select>
          )}
        </Field>
        <Field label="Genre / specialty">
          {(id) => <input id={id} className={INPUT} value={form.genre} placeholder="Afro House, Amapiano" onChange={(e) => update({ genre: e.target.value })} />}
        </Field>
        <Field label="Set starts">
          {(id) => <input id={id} type="time" className={`${INPUT} tabular-nums`} value={form.setStart} onChange={(e) => update({ setStart: e.target.value })} />}
        </Field>
        <Field label="Set ends">
          {(id) => <input id={id} type="time" className={`${INPUT} tabular-nums`} value={form.setEnd} onChange={(e) => update({ setEnd: e.target.value })} />}
        </Field>
        <Field label="Stage">
          {(id) => <input id={id} className={INPUT} value={form.stage} onChange={(e) => update({ stage: e.target.value })} />}
        </Field>
        <Field label="Confirmation">
          {(id) => (
            <select id={id} className={INPUT} value={form.confirmation} onChange={(e) => update({ confirmation: e.target.value })}>
              {LINEUP_CONFIRMATIONS.map((status) => <option key={status}>{status}</option>)}
            </select>
          )}
        </Field>

        <Field label="Instagram" hint="Handle or link. We convert @name to a full instagram.com URL." className="sm:col-span-2">
          {(id) => <input id={id} className={INPUT} value={form.instagramUrl} placeholder="@handle or https://instagram.com/..." onChange={(e) => update({ instagramUrl: e.target.value })} />}
        </Field>

        <div className="space-y-2 sm:col-span-2">
          <div className="flex items-center justify-between">
            <p className={LABEL}>Social & EPK links</p>
            <button
              type="button"
              onClick={() => update({ socialLinks: [...form.socialLinks, { platform: SOCIAL_LINK_FIELDS[0].key, url: '' }] })}
              className="text-xs font-medium text-violet-300 hover:text-violet-200"
            >
              + Add link
            </button>
          </div>
          {form.socialLinks.length === 0 && <p className="text-xs text-zinc-500">No links yet.</p>}
          {form.socialLinks.map((link, index) => (
            <div key={index} className="flex gap-2">
              <select aria-label="Platform" className={`${INPUT} w-40 shrink-0`} value={link.platform} onChange={(e) => setLink(index, { platform: e.target.value })}>
                {SOCIAL_LINK_FIELDS.map((field) => <option key={field.key} value={field.key}>{field.label}</option>)}
              </select>
              <input aria-label="Link URL" className={INPUT} value={link.url} placeholder={SOCIAL_LINK_FIELDS.find((f) => f.key === link.platform)?.placeholder} onChange={(e) => setLink(index, { url: e.target.value })} />
              <button type="button" aria-label="Remove link" onClick={() => update({ socialLinks: form.socialLinks.filter((_, i) => i !== index) })} className="rounded-xl px-2 text-zinc-500 hover:text-rose-300">
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        {error && <div className="sm:col-span-2"><ErrorNote>{error}</ErrorNote></div>}
      </form>
    </Modal>
  )
}

export default function LineupTab({ event, ctaSignal }) {
  const { currentUser } = useAuth()
  const userId = currentUser?.id
  const [cards, setCards] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [dragIndex, setDragIndex] = useState(null)
  const seenSignal = useRef(ctaSignal)

  useEffect(() => {
    let cancelled = false
    fetchLineup(event.id)
      .then((rows) => !cancelled && setCards(rows))
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [event.id])

  useEffect(() => {
    if (ctaSignal !== seenSignal.current) {
      seenSignal.current = ctaSignal
      setEditing({ isNew: true })
    }
  }, [ctaSignal])

  const handleSaved = (saved, isNew) => {
    setCards((current) => (isNew ? [...current, saved] : current.map((card) => (card.id === saved.id ? saved : card))))
    setEditing(null)
  }

  const handleDelete = async (card) => {
    try {
      await deleteLineupCard(card.id)
      setCards((current) => current.filter((item) => item.id !== card.id))
    } catch (err) {
      setError(err.message)
    }
  }

  const moveCard = async (from, to) => {
    const next = reorderList(cards, from, to)
    if (next === cards) return
    setCards(next)
    try {
      await saveLineupOrder(next)
    } catch (err) {
      setError(err.message)
    }
  }

  const headliners = cards.filter((card) => card.role === 'Headliner').length
  const confirmed = cards.filter((card) => card.confirmation === 'Confirmed').length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 text-xs text-[#8A8F98] tabular-nums">
        <span>{cards.length} on the lineup</span>
        <span>• {headliners} headliner{headliners === 1 ? '' : 's'}</span>
        <span>• {confirmed} confirmed</span>
        <span className="text-zinc-500">• Drag cards to set billing order</span>
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}

      {loading ? (
        <p className="text-sm text-[#8A8F98]">Loading lineup…</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((card, index) => (
            <LineupCardTile
              key={card.id}
              card={card}
              index={index}
              onEdit={setEditing}
              onDelete={handleDelete}
              onDragStart={setDragIndex}
              onDropOn={(to) => {
                moveCard(dragIndex, to)
                setDragIndex(null)
              }}
            />
          ))}
          <button
            type="button"
            onClick={() => setEditing({ isNew: true })}
            className="flex min-h-[12rem] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/[0.15] bg-white/[0.01] text-sm font-medium text-[#8A8F98] transition hover:border-violet-400/50 hover:text-white"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            Add DJ or Host
          </button>
        </div>
      )}

      {!loading && cards.length === 0 && (
        <EmptyState
          title="No one on the lineup yet"
          description="Add your DJs and hosts. They appear as cards on the public event page."
        />
      )}

      {editing && (
        <LineupModal
          card={editing.isNew ? null : editing}
          userId={userId}
          eventId={event.id}
          currentUser={currentUser}
          nextSortOrder={cards.length}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  )
}
