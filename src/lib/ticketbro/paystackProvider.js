import { supabase } from '../supabase'

// TicketBro takes no platform fee. Paystack subaccounts are created with percentage_charge 0.
export const PAYSTACK_FEE_POLICY = { platformPercentCharge: 0 }

// Asks the server to create the organizer's Paystack subaccount. Secrets never leave the server.
export async function registerPaystackSubaccount() {
  try {
    const { data, error } = await supabase.functions.invoke('ticketbro-create-subaccount', { body: {} })
    if (error) return { status: 'unavailable' }
    return data ?? { status: 'unavailable' }
  } catch {
    return { status: 'unavailable' }
  }
}
