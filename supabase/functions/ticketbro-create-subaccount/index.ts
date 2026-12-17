// TicketBro: creates the organizer's Paystack subaccount with percentage_charge 0 (no TicketBro fee).
// Bank name matching is approximate (first word of the saved bank name); verify against Paystack's bank list before launch.
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const secret = Deno.env.get('PAYSTACK_SECRET_KEY')
  if (!secret) return json({ status: 'not_configured' }, 503)

  const url = Deno.env.get('SUPABASE_URL')!
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const anon = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false } })
  const { data: userData, error: userError } = await anon.auth.getUser(token)
  if (userError || !userData.user) return json({ error: 'Sign in required' }, 401)
  const userId = userData.user.id

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const { data: profile, error: profileError } = await admin
    .from('ticketbro_payout_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()
  if (profileError) return json({ error: 'Could not load bank details' }, 500)
  if (!profile || !profile.account_number || !profile.bank_name) return json({ status: 'incomplete' }, 422)
  if (profile.paystack_subaccount_code) return json({ status: 'exists', subaccountCode: profile.paystack_subaccount_code })

  const banksRes = await fetch('https://api.paystack.co/bank?country=south%20africa&perPage=100', {
    headers: { Authorization: `Bearer ${secret}` },
  })
  const banks = await banksRes.json()
  const key = String(profile.bank_name).toLowerCase().split(' ')[0]
  const match = (banks.data ?? []).find((bank: { name: string }) => bank.name.toLowerCase().includes(key))
  if (!match) return json({ status: 'bank_not_mapped' }, 422)

  const res = await fetch('https://api.paystack.co/subaccount', {
    method: 'POST',
    headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      business_name: profile.account_holder_name,
      settlement_bank: match.code,
      account_number: profile.account_number,
      percentage_charge: 0,
    }),
  })
  const result = await res.json()
  if (!res.ok || !result.status) return json({ status: 'failed' }, 502)

  const subaccountCode = result.data.subaccount_code
  const { error: saveError } = await admin
    .from('ticketbro_payout_profiles')
    .update({ paystack_subaccount_code: subaccountCode })
    .eq('user_id', userId)
  if (saveError) return json({ error: 'Subaccount created but not saved' }, 500)

  return json({ status: 'created', subaccountCode })
})
