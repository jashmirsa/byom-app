import { supabase } from './supabase'
import { logError } from './sync'
import { slugify } from './media'

/**
 * Fetch all press folders for the current user (owner).
 * @param {string} userId - The user's ID
 * @returns {Promise<Array>} Array of press folders
 */
export async function fetchPressFolders(userId) {
  if (!userId) return []
  const { data, error } = await supabase
    .from('press_folders')
    .select('*')
    .eq('owner_id', userId)
    .order('created_at', { ascending: false })
  logError('load press folders', error)
  return data || []
}

/**
 * Fetch public press folders for a user (approved, with show_on_card = true).
 * @param {string} userId - The user's ID
 * @returns {Promise<Array>} Array of public press folders
 */
export async function fetchPublicPressFolders(userId) {
  if (!userId) return []
  const { data, error } = await supabase
    .from('press_folders')
    .select('*')
    .eq('owner_id', userId)
    .eq('show_on_card', true)
    .order('created_at', { ascending: false })
  logError('load public press folders', error)
  return data || []
}

/**
 * Fetch a single press folder by ID (for editing or public view).
 * @param {string} folderId - The folder ID
 * @returns {Promise<Object|null>} The folder object or null if not found
 */
export async function fetchPressFolder(folderId) {
  const { data, error } = await supabase
    .from('press_folders')
    .select('*')
    .eq('id', folderId)
    .maybeSingle()
  logError('load press folder', error)
  return data || null
}

/**
 * Fetch a press folder by slug (for public gallery route).
 * @param {string} userId - The user's ID
 * @param {string} slug - The folder slug
 * @returns {Promise<Object|null>} The folder object or null if not found
 */
export async function fetchPressFolderBySlug(userId, slug) {
  const { data, error } = await supabase
    .from('press_folders')
    .select('*')
    .eq('owner_id', userId)
    .eq('slug', slug)
    .maybeSingle()
  logError('load press folder by slug', error)
  return data || null
}

/**
 * Create a new press folder.
 * @param {string} userId - The user's ID
 * @param {Object} folder - The folder data: { title, slug, description, cover_image_url, show_on_card }
 * @returns {Promise<Object>} The created folder or { error: string } on failure
 */
export async function createPressFolder(userId, folder) {
  try {
    const { data, error } = await supabase
      .from('press_folders')
      .insert({
        owner_id: userId,
        title: folder.title || 'Untitled Folder',
        slug: folder.slug || slugify(folder.title || 'folder'),
        description: folder.description || '',
        cover_image_url: folder.cover_image_url || null,
        show_on_card: folder.show_on_card !== false,
      })
      .select()
      .single()
    if (error) {
      console.error('Supabase insert error:', error)
      logError('create press folder', error)
      return { error: error.message || 'Failed to create folder' }
    }
    return data
  } catch (err) {
    console.error('createPressFolder exception:', err)
    return { error: err.message || 'Failed to create folder' }
  }
}

/**
 * Update an existing press folder.
 * @param {string} folderId - The folder ID
 * @param {Object} updates - Partial folder data to update
 * @returns {Promise<Object>} The updated folder or { error: string } on failure
 */
export async function updatePressFolder(folderId, updates) {
  try {
    const { data, error } = await supabase
      .from('press_folders')
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq('id', folderId)
      .select()
      .single()
    if (error) {
      console.error('Supabase update error:', error)
      logError('update press folder', error)
      return { error: error.message || 'Failed to update folder' }
    }
    return data
  } catch (err) {
    console.error('updatePressFolder exception:', err)
    return { error: err.message || 'Failed to update folder' }
  }
}

/**
 * Delete a press folder (without affecting the photos inside).
 * @param {string} folderId - The folder ID
 * @returns {Promise<Object>} { ok: true } or { error: string } on failure
 */
export async function deletePressFolder(folderId, userId) {
  if (!folderId || !userId) return { error: 'Unable to identify this folder.' }

  try {
    // Press photos live in press_kits.data, so move them to General Press before removing the folder.
    const { data: pressKit, error: fetchError } = await supabase
      .from('press_kits')
      .select('data')
      .eq('owner_id', userId)
      .maybeSingle()
    if (fetchError) throw fetchError

    const data = pressKit?.data || {}
    const pressMedia = Array.isArray(data.pressMedia) ? data.pressMedia : []
    const reassignedMedia = pressMedia.map((photo) =>
      photo.folder_id === folderId ? { ...photo, folder_id: null } : photo,
    )

    if (reassignedMedia.some((photo, index) => photo !== pressMedia[index])) {
      const { error: updateError } = await supabase
        .from('press_kits')
        .update({ data: { ...data, pressMedia: reassignedMedia } })
        .eq('owner_id', userId)
      if (updateError) throw updateError
    }

    const { error: deleteError } = await supabase
      .from('press_folders')
      .delete()
      .eq('id', folderId)
      .eq('owner_id', userId)
    if (deleteError) throw deleteError
    return { ok: true }
  } catch (error) {
    logError('delete press folder', error)
    return { error: error.message || 'Failed to delete folder.' }
  }
}

/**
 * Generate a unique slug for a new folder.
 * If the slug already exists, appends a numeric suffix.
 * @param {string} userId - The user's ID
 * @param {string} title - The folder title
 * @returns {Promise<string>} A unique slug
 */
export async function generateUniqueFolderSlug(userId, title) {
  let slug = slugify(title)
  let attempt = 1
  let isUnique = false

  while (!isUnique && attempt < 100) {
    const testSlug = attempt === 1 ? slug : `${slug}-${attempt}`
    const { data, error } = await supabase
      .from('press_folders')
      .select('id', { count: 'exact', head: true })
      .eq('owner_id', userId)
      .eq('slug', testSlug)

    if (!error && (data || []).length === 0) {
      slug = testSlug
      isUnique = true
    }
    attempt += 1
  }

  return slug
}
