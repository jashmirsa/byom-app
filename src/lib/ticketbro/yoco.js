import { supabase } from '../supabase'

// Calls a TicketBro Edge Function and surfaces the server's readable error message when one is returned.
async function invokeTicketbro(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body })
  if (error) {
    let message = 'Something went wrong. Please try again.'
    try {
      const payload = await error.context?.json?.()
      if (payload?.error) message = payload.error
    } catch {
      // Keep the generic message when the body is not JSON.
    }
    throw new Error(message)
  }
  return data
}

// Creates a pending order and either returns a Yoco redirect URL or fulfils a free order immediately.
export function createYocoCheckout({ slug, items, buyer, promoCode, ref, origin }) {
  return invokeTicketbro('ticketbro-create-checkout', { slug, items, buyer, promoCode, ref, origin })
}

// Polled by the return page. Requires the access token issued at checkout.
export function fetchOrderStatus({ orderId, accessToken }) {
  return invokeTicketbro('ticketbro-order-status', { orderId, accessToken })
}
