-- ---------------------------------------------------------------------------
-- TicketBro: Yoco online checkout.
-- Orders are created as 'pending' with server-side totals. Tickets are issued only
-- when the payment is confirmed (webhook or free order) via ticketbro_mark_order_paid.
-- Idempotent. Ends with a PostgREST schema reload.
-- ---------------------------------------------------------------------------

-- 1. Order columns for provider references, webhook de-duplication and buyer access.
alter table public.ticketbro_orders
  add column if not exists provider_reference text,
  add column if not exists webhook_event_id text,
  add column if not exists access_token text,
  add column if not exists paid_at timestamptz;

create unique index if not exists ticketbro_orders_webhook_event_uidx
  on public.ticketbro_orders (webhook_event_id) where webhook_event_id is not null;

create unique index if not exists ticketbro_orders_provider_reference_uidx
  on public.ticketbro_orders (provider_reference) where provider_reference is not null;

create unique index if not exists ticketbro_orders_access_token_uidx
  on public.ticketbro_orders (access_token) where access_token is not null;

-- ---------------------------------------------------------------------------
-- 2. Create a pending order (service role only). Totals come from ticketbro_quote.
--    No tickets are issued and no promo redemption is counted here.
-- ---------------------------------------------------------------------------
create or replace function public.ticketbro_create_pending_order(
  p_slug text,
  p_items jsonb,
  p_buyer_name text,
  p_buyer_email text,
  p_buyer_phone text,
  p_promo_code text,
  p_ref text,
  p_payment_provider text,
  p_access_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.ticketbro_events;
  v_quote jsonb;
  v_order_id uuid;
  v_affiliate_id uuid;
  v_promo_id uuid := null;
  v_promo_code text := null;
  v_item jsonb;
  v_tier public.ticketbro_tiers;
begin
  select * into v_event from public.ticketbro_events where slug = lower(p_slug) limit 1;
  if not found then
    raise exception 'This event could not be found.';
  end if;

  if p_buyer_name is null or btrim(p_buyer_name) = '' or p_buyer_email is null or position('@' in p_buyer_email) < 2 then
    raise exception 'Enter the buyer name and a valid email address.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Choose at least one ticket.';
  end if;

  -- Validates sale windows, stock, quantity limits and promo code; returns server-side totals.
  v_quote := public.ticketbro_quote(p_slug, p_items, coalesce(p_promo_code, ''));

  if nullif(btrim(coalesce(p_promo_code, '')), '') is not null then
    select id, code into v_promo_id, v_promo_code
    from public.ticketbro_promo_codes
    where event_id = v_event.id and code = upper(btrim(p_promo_code))
    limit 1;
  end if;

  if nullif(btrim(coalesce(p_ref, '')), '') is not null then
    select a.id into v_affiliate_id
    from public.ticketbro_affiliates a
    where a.event_id = v_event.id and a.slug = lower(btrim(p_ref)) and a.is_active
    limit 1;
  end if;

  insert into public.ticketbro_orders (
    event_id, user_id, buyer_name, buyer_email, buyer_phone,
    subtotal_cents, discount_cents, fee_cents, total_cents, currency,
    status, payment_provider, promoter_id, promo_code_id, promo_code, is_test, access_token
  ) values (
    v_event.id, v_event.user_id, btrim(p_buyer_name), btrim(p_buyer_email), coalesce(btrim(p_buyer_phone), ''),
    (v_quote->>'subtotalCents')::integer, (v_quote->>'discountCents')::integer,
    (v_quote->>'feeCents')::integer, (v_quote->>'totalCents')::integer, 'ZAR',
    'pending', coalesce(nullif(p_payment_provider, ''), 'yoco'), v_affiliate_id, v_promo_id, v_promo_code, false, p_access_token
  )
  returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items) loop
    select * into v_tier
    from public.ticketbro_tiers
    where id = (v_item->>'tier_id')::uuid and event_id = v_event.id;
    if not found then
      raise exception 'One of the ticket tiers is no longer available.';
    end if;

    insert into public.ticketbro_order_items (order_id, tier_id, quantity, unit_price_cents)
    values (v_order_id, v_tier.id, (v_item->>'quantity')::integer, v_tier.price_cents);
  end loop;

  return jsonb_build_object(
    'orderId', v_order_id,
    'eventTitle', v_event.title,
    'totalCents', (v_quote->>'totalCents')::integer
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Mark a pending order paid and issue its tickets (service role only).
--    Idempotent: an already-paid order returns alreadyPaid = true.
-- ---------------------------------------------------------------------------
create or replace function public.ticketbro_mark_order_paid(
  p_order_id uuid,
  p_payment_provider text,
  p_provider_reference text,
  p_webhook_event_id text,
  p_amount_cents integer,
  p_currency text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.ticketbro_orders;
  v_issued integer;
begin
  select * into v_order from public.ticketbro_orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found.';
  end if;

  if v_order.status = 'paid' then
    return jsonb_build_object('orderId', v_order.id, 'alreadyPaid', true);
  end if;

  if v_order.status <> 'pending' then
    raise exception 'Order is % and cannot be paid.', v_order.status;
  end if;

  if p_currency is distinct from v_order.currency or p_amount_cents is distinct from v_order.total_cents then
    raise exception 'Payment amount does not match the order.';
  end if;

  if v_order.promo_code_id is not null then
    update public.ticketbro_promo_codes
    set redemptions = redemptions + 1
    where id = v_order.promo_code_id;
  end if;

  insert into public.ticketbro_issued_tickets (event_id, user_id, tier_id, order_id, qr_token, holder_name, holder_email)
  select v_order.event_id, v_order.user_id, oi.tier_id, v_order.id,
         replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
         v_order.buyer_name, v_order.buyer_email
  from public.ticketbro_order_items oi
  cross join lateral generate_series(1, oi.quantity) as seat
  where oi.order_id = v_order.id;
  get diagnostics v_issued = row_count;

  update public.ticketbro_orders
  set status = 'paid',
      paid_at = now(),
      payment_provider = coalesce(nullif(p_payment_provider, ''), payment_provider),
      provider_reference = coalesce(p_provider_reference, provider_reference),
      webhook_event_id = coalesce(p_webhook_event_id, webhook_event_id)
  where id = v_order.id;

  return jsonb_build_object('orderId', v_order.id, 'alreadyPaid', false, 'ticketCount', v_issued);
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Lock both functions down to the service role (Edge Functions only).
-- ---------------------------------------------------------------------------
revoke all on function public.ticketbro_create_pending_order(text, jsonb, text, text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.ticketbro_mark_order_paid(uuid, text, text, text, integer, text) from public, anon, authenticated;

grant execute on function public.ticketbro_create_pending_order(text, jsonb, text, text, text, text, text, text, text) to service_role;
grant execute on function public.ticketbro_mark_order_paid(uuid, text, text, text, integer, text) to service_role;

-- ---------------------------------------------------------------------------
-- 5. Schema reload so PostgREST sees the new columns and functions.
-- ---------------------------------------------------------------------------
NOTIFY pgrst, 'reload schema';
