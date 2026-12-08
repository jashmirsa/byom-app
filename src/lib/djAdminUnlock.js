import { supabase } from './supabase'
import { logError } from './sync'

/**
 * Toggle DJ Prep unlock status for a user (admin only)
 * @param {string} userId - The user ID to toggle
 * @param {boolean} shouldUnlock - Whether to unlock (true) or lock (false)
 * @param {string} adminUserId - The admin user ID performing the action
 * @returns {Promise<{ok: boolean, error?: string}>}
 */
export async function toggleDjPrepAccess(userId, shouldUnlock, adminUserId) {
  if (!userId || !adminUserId) {
    return { ok: false, error: 'Missing user ID or admin ID' }
  }

  try {
    const now = new Date().toISOString()
    const { data, error } = await supabase
      .from('user_plugins')
      .upsert(
        {
          user_id: userId,
          dj_prep_unlocked: shouldUnlock,
          unlocked_at: shouldUnlock ? now : null,
          unlocked_by: adminUserId,
          updated_at: now,
        },
        { onConflict: 'user_id' },
      )
      .select('user_id, dj_prep_unlocked')
      .maybeSingle()

    if (error) {
      logError('update dj plugin status', error)
      return { ok: false, error: error.message }
    }

    // RLS silently filters the write when the caller is not an admin, so an empty result means nothing changed.
    if (!data) {
      return { ok: false, error: 'Update was blocked by row-level security. Check the admin policy on user_plugins.' }
    }

    return { ok: true }
  } catch (err) {
    logError('toggle dj prep access', err)
    return { ok: false, error: err.message }
  }
}

/**
 * Load DJ Prep unlock state for every user (admin only)
 * @returns {Promise<{ok: boolean, statuses: Record<string, boolean>, error?: string}>}
 */
export async function fetchDjPrepStatuses() {
  const { data, error } = await supabase.from('user_plugins').select('user_id, dj_prep_unlocked')

  if (error) {
    logError('load dj prep statuses', error)
    return { ok: false, statuses: {}, error: error.message }
  }

  return {
    ok: true,
    statuses: Object.fromEntries((data ?? []).map((row) => [row.user_id, row.dj_prep_unlocked === true])),
  }
}
