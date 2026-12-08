import { useState, useRef } from 'react'
import { Copy, X, Upload, Trash2, Image, Check } from 'lucide-react'
import { createPressFolder, generateUniqueFolderSlug, updatePressFolder } from '../lib/pressFolders'
import { useToast } from '../context/ToastContext'
import { uploadMediaFile } from '../lib/storage'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../lib/classes'

export default function FolderEditorModal({ userId, folder, onSave, onCancel, onCopyLink, onDelete, pressPhotos = [] }) {
  const { notify } = useToast()
  const fileInputRef = useRef(null)
  const [title, setTitle] = useState(folder?.title || '')
  const [description, setDescription] = useState(folder?.description || '')
  const [showOnCard, setShowOnCard] = useState(folder?.show_on_card !== false)
  const [coverImageUrl, setCoverImageUrl] = useState(folder?.cover_image_url || '')
  const [coverImagePreview, setCoverImagePreview] = useState(folder?.cover_image_url || null)
  const [isSaving, setIsSaving] = useState(false)
  const [isUploadingCover, setIsUploadingCover] = useState(false)
  const [slug, setSlug] = useState(folder?.slug || '')
  const [showPhotoSelector, setShowPhotoSelector] = useState(false)

  const isEditing = !!folder?.id
  const isComplete = title.trim() && slug.trim()

  const handleSave = async (e) => {
    e.preventDefault()
    if (!isComplete) {
      notify('Please enter a folder name', 'error')
      return
    }

    if (isUploadingCover) {
      notify('Please wait for the cover image to finish uploading', 'error')
      return
    }

    setIsSaving(true)
    try {
      let result
      if (isEditing) {
        result = await updatePressFolder(folder.id, {
          title: title.trim(),
          description: description.trim(),
          show_on_card: showOnCard,
          cover_image_url: coverImageUrl || null,
        })
      } else {
        const uniqueSlug = await generateUniqueFolderSlug(userId, slug || title)
        result = await createPressFolder(userId, {
          title: title.trim(),
          slug: uniqueSlug,
          description: description.trim(),
          show_on_card: showOnCard,
          cover_image_url: coverImageUrl || null,
        })
      }

      if (result.error) {
        notify(result.error, 'error')
        return
      }

      notify(`Folder ${isEditing ? 'updated' : 'created'} successfully`)
      onSave(result)
    } catch (error) {
      console.error('Folder save error:', error)
      notify(error.message || 'Failed to save folder', 'error')
    } finally {
      setIsSaving(false)
    }
  }

  const handleCoverFileSelect = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      notify('Only JPEG, PNG, and WebP images are supported', 'error')
      return
    }

    if (file.size > 15 * 1024 * 1024) {
      notify('File must be under 15 MB', 'error')
      return
    }

    setIsUploadingCover(true)
    try {
      // Create a temporary preview while uploading
      const previewUrl = URL.createObjectURL(file)
      setCoverImagePreview(previewUrl)

      // Upload to storage
      const filename = `gallery-cover-${Date.now()}.jpg`
      const uploadPath = `${userId}/press-folders/${filename}`
      
      let url
      try {
        url = await uploadMediaFile(file, uploadPath, { maxDimension: 800, quality: 0.85 })
      } catch (uploadError) {
        console.error('Image upload error:', uploadError)
        throw new Error(uploadError.message || 'Failed to upload image to storage')
      }

      if (!url) {
        throw new Error('Upload returned no URL')
      }

      setCoverImageUrl(url)
      notify('Cover image uploaded successfully', 'success')
      setShowPhotoSelector(false)
    } catch (error) {
      console.error('Cover file select error:', error)
      notify(`Upload failed: ${error.message || 'Unknown error'}`, 'error')
      setCoverImagePreview(null)
      setCoverImageUrl(folder?.cover_image_url || '')
    } finally {
      setIsUploadingCover(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const handleSelectPhotoFromLibrary = (photo) => {
    setCoverImageUrl(photo.dataUrl)
    setCoverImagePreview(photo.dataUrl)
    setShowPhotoSelector(false)
    notify(`Cover set to: ${photo.name}`, 'success')
  }

  const handleRemoveCover = () => {
    setCoverImageUrl('')
    setCoverImagePreview(null)
    notify('Cover image removed', 'info')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="glass max-w-md w-full rounded-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header (Pinned) */}
        <div className="flex-shrink-0 px-6 pt-6 pb-4 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">
            {isEditing ? 'Edit Folder' : 'New Gallery Folder'}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="p-1 hover:bg-white/10 rounded-lg transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body (Scrollable) */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-2">
              Folder Name <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder=""
              className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-white/30 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-2">
              Subtitle / Venue (Optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder=""
              className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-white/30 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-2">
              Folder URL Slug
            </label>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder={title ? `${title.toLowerCase().replace(/\s+/g, '-')}` : 'folder-name'}
              disabled={isEditing}
              className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-white/30 focus:outline-none disabled:opacity-50"
            />
            <p className="mt-1 text-xs text-zinc-500">
              URL-safe identifier (auto-generated if left blank)
            </p>
          </div>

          {/* Cover Image Section */}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-2">
              Cover Image (Optional)
            </label>

            {/* Cover Preview */}
            {coverImagePreview && (
              <div className="relative mb-3 rounded-lg border border-white/10 overflow-hidden bg-black/40 h-32 w-full">
                <img
                  src={coverImagePreview}
                  alt="Cover preview"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 hover:opacity-100 transition flex items-center justify-center">
                  <button
                    type="button"
                    onClick={handleRemoveCover}
                    className="p-2 bg-red-500/80 hover:bg-red-600 rounded-lg transition"
                    title="Remove cover"
                  >
                    <Trash2 className="h-4 w-4 text-white" />
                  </button>
                </div>
              </div>
            )}

            {/* Upload/Select Buttons */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploadingCover}
                className={`flex-1 flex items-center justify-center gap-2 ${BUTTON_GHOST} text-xs py-2`}
              >
                <Upload className="h-4 w-4" />
                {isUploadingCover ? 'Uploading...' : 'Upload Image'}
              </button>

              {(pressPhotos || []).length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowPhotoSelector(!showPhotoSelector)}
                  className={`flex-1 flex items-center justify-center gap-2 ${BUTTON_GHOST} text-xs py-2`}
                >
                  <Image className="h-4 w-4" />
                  From Gallery
                </button>
              )}
            </div>

            {/* Hidden File Input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleCoverFileSelect}
              className="hidden"
            />

            <p className="mt-1 text-xs text-zinc-500">
              {coverImageUrl ? 'Click image to remove' : 'JPG, PNG or WebP (max 15 MB)'}
            </p>
          </div>

          {/* Photo Selector Dropdown */}
          {showPhotoSelector && (pressPhotos || []).length > 0 && (
            <div className="border border-white/10 rounded-lg bg-black/60 p-3 max-h-32 overflow-y-auto">
              <p className="text-xs text-zinc-400 mb-2 font-medium">Select from uploaded photos:</p>
              <div className="grid grid-cols-3 gap-2">
                {pressPhotos.map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => handleSelectPhotoFromLibrary(photo)}
                    className="relative h-16 rounded-lg border border-white/20 overflow-hidden hover:border-white/40 transition group"
                  >
                    <img
                      src={photo.dataUrl}
                      alt={photo.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                      <Check className="h-4 w-4 text-white" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={showOnCard}
                onChange={(e) => setShowOnCard(e.target.checked)}
                className="h-4 w-4 rounded border-white/20 accent-white"
              />
              <span className="text-sm text-zinc-200">Show on public booking card</span>
            </label>
          </div>
        </form>

        {/* Footer (Sticky) */}
        <div className="flex-shrink-0 px-6 py-4 border-t border-white/10 space-y-3">
          {isEditing && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(folder)}
              className="w-full rounded-xl border border-red-400/20 bg-red-500/[0.04] px-4 py-2 text-sm text-red-300/80 transition hover:border-red-400/40 hover:bg-red-500/10 hover:text-red-200"
            >
              Delete Folder
            </button>
          )}
          {/* Copy Share Link Button (Only when editing and shown on card) */}
          {isEditing && showOnCard && (
            <button
              type="button"
              onClick={() => onCopyLink(folder?.id)}
              className={`${BUTTON_GHOST} w-full text-sm`}
            >
              <Copy className="h-4 w-4" />
              Copy Share Link
            </button>
          )}

          {/* Preview URL during creation */}
          {!isEditing && slug && (
            <div className="text-xs text-zinc-400 bg-black/40 rounded-lg px-3 py-2 border border-white/10">
              <p className="font-medium text-zinc-300 mb-1">Preview URL:</p>
              <p className="break-all font-mono text-zinc-500">
                /card/[username]/gallery/{slug}
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onCancel}
              className={BUTTON_GHOST}
            >
              Cancel
            </button>
            <button
              type="submit"
              onClick={handleSave}
              disabled={!isComplete || isSaving || isUploadingCover}
              className={BUTTON_PRIMARY}
            >
              {isSaving ? 'Saving...' : isEditing ? 'Update Folder' : 'Create Folder'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

