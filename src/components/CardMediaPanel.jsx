import { useState } from 'react'
import ImageDropzone from './ImageDropzone'
import SaveChangesButton from './SaveChangesButton'
import TextField from './TextField'
import { useAccount } from '../context/AccountContext'
import { useMedia } from '../context/MediaContext'
import { useToast } from '../context/ToastContext'
import { useSaveAction } from '../hooks/useSaveAction'
import { FRAME_PRESETS } from '../lib/framing'

export default function CardMediaPanel({ onChanged }) {
  const { brandKit, updateBrandKit } = useAccount()
  const { updatePressKit, saveMedia } = useMedia()
  const { notify } = useToast()
  const [nameDraft, setNameDraft] = useState(brandKit.displayName)
  const [taglineDraft, setTaglineDraft] = useState(brandKit.tagline)
  const [nameError, setNameError] = useState('')

  const trimmedName = nameDraft.trim()
  const identityDirty = trimmedName !== brandKit.displayName || taglineDraft.trim() !== brandKit.tagline

  // Image changes upload and save straight away; a failure is shown and nothing is stored.
  const saveImage = async (patch, message) => {
    const result = await updateBrandKit(patch)
    if (!result.ok) {
      notify(result.error || 'The image could not be saved.', 'error')
      return
    }
    onChanged?.()
    notify(message)
  }

  // Display name and tagline sync to the brand kit (sidebar, public card) and the press kit.
  const saveIdentity = async () => {
    if (!trimmedName) {
      setNameError('Add a display name.')
      return { ok: false, error: 'Add a display name.' }
    }
    setNameError('')
    const tagline = taglineDraft.trim()
    const brandResult = await updateBrandKit({ displayName: trimmedName, tagline })
    if (!brandResult.ok) return brandResult
    updatePressKit({ displayName: trimmedName, tagline })
    const mediaResult = await saveMedia()
    if (!mediaResult.ok) return mediaResult
    setNameDraft(trimmedName)
    setTaglineDraft(tagline)
    onChanged?.()
    return { ok: true }
  }

  const identity = useSaveAction(saveIdentity, identityDirty)

  return (
    <section className="glass flex flex-col gap-6 rounded-2xl p-6">
      <div>
        <h2 className="text-sm font-semibold text-white">Card Media</h2>
        <p className="mt-1 text-xs text-zinc-500">Images save as soon as they upload. Identity changes need Save Changes.</p>
      </div>
      <div className="flex flex-col gap-4">
        <TextField label="Display name" value={nameDraft} onChange={(event) => setNameDraft(event.target.value)} error={nameError} />
        <TextField label="Tagline (optional)" value={taglineDraft} onChange={(event) => setTaglineDraft(event.target.value)} />
        <p className="text-xs text-zinc-500">
          Public card: <span className="text-zinc-300">/card/{brandKit.username || 'your-name'}</span>. The username is set in Brand Kit and does not change with the display name.
        </p>
        <div className="flex justify-end">
          <SaveChangesButton status={identity.status} dirty={identityDirty} onClick={identity.run} />
        </div>
      </div>
      <ImageDropzone
        label="Profile picture"
        hint="Square works best. Drag and zoom to frame it after upload."
        value={brandKit.profilePicture}
        onChange={(profilePicture) =>
          saveImage({ profilePicture }, profilePicture ? 'Profile picture updated' : 'Profile picture removed')
        }
        framing={FRAME_PRESETS.avatar}
        previewClassName="h-24 w-24 shrink-0 rounded-full bg-white/5 object-cover"
      />
      <ImageDropzone
        label="Cover photo"
        hint="Wide landscape image. Drag and zoom to frame it after upload."
        value={brandKit.coverPhoto}
        onChange={(coverPhoto) => saveImage({ coverPhoto }, coverPhoto ? 'Cover photo updated' : 'Cover photo removed')}
        framing={FRAME_PRESETS.cover}
        previewClassName="aspect-[16/5] w-full rounded-xl bg-white/5 object-cover"
      />
    </section>
  )
}
