import { supabase } from '../supabase'
import { errorMessage } from '../persistRows'
import { updateEvent } from './data'

const ticketFromRow = (row) => ({
  id: row.id,
  qrToken: row.qr_token,
  shortCode: row.short_code ?? '',
  holderName: row.holder_name ?? '',
  holderEmail: row.holder_email ?? '',
  holderPhone: row.holder_phone ?? '',
  passNumber: row.pass_number ?? null,
  status: row.status,
  isComp: row.is_comp ?? false,
  checkedInAt: row.checked_in_at ?? null,
})

const issuanceFromRow = (row) => ({
  id: row.id,
  eventId: row.event_id,
  mode: row.mode,
  batchLabel: row.batch_label ?? '',
  passLabel: row.pass_label ?? '',
  customNote: row.custom_note ?? '',
  quantity: row.quantity ?? 0,
  status: row.status,
  designSnapshot: row.design_snapshot ?? {},
  createdAt: row.created_at,
  tickets: (row.ticketbro_issued_tickets ?? [])
    .map(ticketFromRow)
    .sort((a, b) => (a.passNumber ?? 0) - (b.passNumber ?? 0)),
})

// entries: [{ name, email, phone, quantity }]. Mode: single_guest | guest_batch | anonymous_batch.
export async function issuePasses({ eventId, mode, batchLabel, passLabel, customNote, tierId, entries, design }) {
  const { data, error } = await supabase.rpc('ticketbro_issue_passes', {
    p_event_id: eventId,
    p_mode: mode,
    p_batch_label: batchLabel || null,
    p_pass_label: passLabel || null,
    p_custom_note: customNote || null,
    p_tier_id: tierId || null,
    p_entries: entries,
    p_design: design ?? {},
  })
  if (error) throw new Error(errorMessage(error))
  return {
    issuanceId: data?.issuanceId,
    passes: (data?.passes ?? []).map((pass) => ({
      id: pass.id,
      qrToken: pass.qrToken,
      shortCode: pass.shortCode ?? '',
      holderName: pass.holderName ?? '',
      holderEmail: pass.holderEmail ?? '',
      holderPhone: pass.holderPhone ?? '',
      passNumber: pass.passNumber ?? null,
      status: pass.status,
    })),
  }
}

export async function fetchIssuances(eventId) {
  const { data, error } = await supabase
    .from('ticketbro_issuances')
    .select('*, ticketbro_issued_tickets(*)')
    .eq('event_id', eventId)
    .order('created_at', { ascending: false })
  if (error) throw new Error(errorMessage(error))
  return (data ?? []).map(issuanceFromRow)
}

export async function revokeIssuance(issuanceId) {
  const { data, error } = await supabase.rpc('ticketbro_revoke_issuance', { p_issuance_id: issuanceId })
  if (error) throw new Error(errorMessage(error))
  return data ?? 0
}

export async function revokePass(ticketId) {
  const { error } = await supabase.rpc('ticketbro_revoke_pass', { p_ticket_id: ticketId })
  if (error) throw new Error(errorMessage(error))
  return true
}

// Public lookup for the /pass/:token page. Returns null when the token is unknown.
export async function fetchPassByToken(token) {
  const { data, error } = await supabase.rpc('ticketbro_pass_by_token', { p_token: token })
  if (error) throw new Error(errorMessage(error))
  return data ?? null
}

export function saveTicketDesign(eventId, ticketDesign) {
  return updateEvent(eventId, { ticketDesign })
}
