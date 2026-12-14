import { supabase } from './supabase'

// Asks the send-gig-status-email function to notify guests and the promoter.
// Call this only after the status change has been saved.
export async function notifyGigStatusChange({ gigId, action, reason = '' }) {
  const { data, error } = await supabase.functions.invoke('send-gig-status-email', {
    body: { gigId, action, reason },
  })
  if (error) return { ok: false, error: await readInvokeError(error) }
  if (!data?.ok) return { ok: false, error: data?.error || 'Notifications could not be sent.' }
  return data
}

// The function's JSON error is hidden behind the generic invoke error, so read the response body when present.
async function readInvokeError(error) {
  try {
    const body = JSON.parse(await error.context.text())
    if (body?.error) return body.error
  } catch {
    // No readable body; fall back to the generic message below.
  }
  return error?.message || 'Notifications could not be sent.'
}
