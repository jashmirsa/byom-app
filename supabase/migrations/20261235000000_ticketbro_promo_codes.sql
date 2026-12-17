-- TicketBro promo codes.
-- Reuses public.ticketbro_promo_codes (created in 20261227000000) and its `redemptions` counter.
-- Adds the admin-facing fields, a single shared discount helper, and redefines quote and checkout
-- with the SAME signatures as 20261233000000 so existing callers keep working.
-- The processing fee logic (ticketbro_processing_fee_cents on subtotal - discount) is unchanged.

-- ---------------------------------------------------------------------------
-- 1. Promo code columns
-- ---------------------------------------------------------------------------

alter table public.ticketbro_promo_codes add column if not exists is_active boolean not null default true;
alter table public.ticketbro_promo_codes add column if not exists min_tickets integer not null default 1 check (min_tickets >= 1);
alter table public.ticketbro_promo_codes add column if not exists per_email_limit integer check (per_email_limit is null or per_email_limit >= 1);
alter table public.ticketbro_promo_codes add column if not exists internal_note text not null default '';
alter table public.ticketbro_promo_codes add column if not exists updated_at timestamptz not null default now();

-- Percent codes must be a whole percentage between 1 and 100. Fixed codes are integer cents.
alter table public.ticketbro_promo_codes drop constraint if exists ticketbro_promo_codes_percent_range;
alter table public.ticketbro_promo_codes add constraint ticketbro_promo_codes_percent_range
  check (discount_type = 'fixed' or discount_value between 1 and 100);

create unique index if not exists ticketbro_promo_codes_event_code_key
  on public.ticketbro_promo_codes (event_id, upper(code));

create or replace function public.ticketbro_promo_codes_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists ticketbro_promo_codes_touch on public.ticketbro_promo_codes;
create trigger ticketbro_promo_codes_touch
  before update on public.ticketbro_promo_codes
  for each row execute function public.ticketbro_promo_codes_touch();

-- ---------------------------------------------------------------------------
-- 2. Order columns. discount_cents becomes bigint; promo_code keeps the code used at checkout.
-- ---------------------------------------------------------------------------

alter table public.ticketbro_orders add column if not exists promo_code text;
alter table public.ticketbro_orders alter column discount_cents type bigint;
create index if not exists ticketbro_orders_promo_idx
  on public.ticketbro_orders (promo_code_id) where promo_code_id is not null;

-- ---------------------------------------------------------------------------
-- 3. Shared discount rules used by both quote and checkout.
--    p_eligible_subtotal / p_eligible_qty: the tickets the code applies to.
--    p_buyer_email: null for quotes (no buyer yet), so the per-email limit is skipped.
-- ---------------------------------------------------------------------------

create or replace function public.ticketbro_promo_discount(
  p_promo public.ticketbro_promo_codes,
  p_eligible_subtotal integer,
  p_eligible_qty integer,
  p_buyer_email text
)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_used_by_email integer;
  v_discount integer;
begin
  if not p_promo.is_active then
    raise exception 'This code is paused.';
  end if;
  if p_promo.valid_from is not null and now() < p_promo.valid_from then
    raise exception 'Starts on %.', to_char(p_promo.valid_from at time zone 'Africa/Johannesburg', 'DD Mon YYYY, HH24:MI');
  end if;
  if p_promo.valid_until is not null and now() > p_promo.valid_until then
    raise exception 'This code has expired.';
  end if;
  if p_promo.max_redemptions is not null and p_promo.redemptions >= p_promo.max_redemptions then
    raise exception 'Usage limit reached.';
  end if;
  if coalesce(p_eligible_qty, 0) = 0 or coalesce(p_eligible_subtotal, 0) = 0 then
    raise exception 'Not valid for selected tickets.';
  end if;
  if p_eligible_qty < p_promo.min_tickets then
    raise exception 'Requires at least % tickets.', p_promo.min_tickets;
  end if;

  if p_promo.per_email_limit is not null and nullif(btrim(coalesce(p_buyer_email, '')), '') is not null then
    -- Test orders are excluded so owners can preview codes freely.
    select count(*) into v_used_by_email
    from public.ticketbro_orders o
    where o.promo_code_id = p_promo.id
      and o.status = 'paid'
      and not o.is_test
      and lower(o.buyer_email) = lower(btrim(p_buyer_email));
    if v_used_by_email >= p_promo.per_email_limit then
      raise exception 'You''ve already used this code.';
    end if;
  end if;

  -- Percent rounds to the nearest cent (amounts are already integer cents).
  v_discount := case
    when p_promo.discount_type = 'percent' then round(p_eligible_subtotal * p_promo.discount_value / 100.0)::integer
    else p_promo.discount_value
  end;

  return least(v_discount, p_eligible_subtotal);
end;
$$;

revoke all on function public.ticketbro_promo_discount(public.ticketbro_promo_codes, integer, integer, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Quote (same signature as 20261233000000)
-- ---------------------------------------------------------------------------

create or replace function public.ticketbro_quote(p_slug text, p_items jsonb, p_promo_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_event public.ticketbro_events;
  v_is_owner boolean;
  v_item jsonb;
  v_tier public.ticketbro_tiers;
  v_qty integer;
  v_sold bigint;
  v_subtotal integer := 0;
  v_eligible integer := 0;
  v_eligible_qty integer := 0;
  v_discount integer := 0;
  v_fee integer := 0;
  v_promo public.ticketbro_promo_codes;
  v_has_promo boolean := nullif(btrim(coalesce(p_promo_code, '')), '') is not null;
begin
  select * into v_event from public.ticketbro_events where slug = lower(p_slug) limit 1;
  if not found then
    raise exception 'This event could not be found.';
  end if;

  v_is_owner := auth.uid() is not null and v_event.user_id = auth.uid();
  if not v_event.is_published and not v_is_owner then
    raise exception 'Event not live yet.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Choose at least one ticket.';
  end if;

  if v_has_promo then
    select * into v_promo
    from public.ticketbro_promo_codes
    where event_id = v_event.id and code = upper(btrim(p_promo_code));
    if not found then
      raise exception 'Promo code not found.';
    end if;
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 20 then
      raise exception 'Choose between 1 and 20 tickets per tier.';
    end if;

    select * into v_tier
    from public.ticketbro_tiers
    where id = (v_item->>'tier_id')::uuid and event_id = v_event.id;
    if not found then
      raise exception 'One of the ticket tiers is no longer available.';
    end if;

    if v_tier.is_hidden or v_tier.is_closed then
      raise exception '% is not on sale.', v_tier.name;
    end if;
    if (v_tier.sales_start is not null and now() < v_tier.sales_start)
      or (v_tier.sales_end is not null and now() > v_tier.sales_end) then
      raise exception '% sales are not open right now.', v_tier.name;
    end if;

    if v_tier.quantity_cap is not null then
      select count(*) into v_sold from public.ticketbro_issued_tickets where tier_id = v_tier.id and status = 'valid';
      if v_sold + v_qty > v_tier.quantity_cap then
        raise exception 'Only % ticket(s) left for %.', greatest(v_tier.quantity_cap - v_sold, 0), v_tier.name;
      end if;
    end if;

    v_subtotal := v_subtotal + v_tier.price_cents * v_qty;
    if v_has_promo and (cardinality(v_promo.tier_ids) = 0 or v_tier.id = any (v_promo.tier_ids)) then
      v_eligible := v_eligible + v_tier.price_cents * v_qty;
      v_eligible_qty := v_eligible_qty + v_qty;
    end if;
  end loop;

  if v_has_promo then
    v_discount := public.ticketbro_promo_discount(v_promo, v_eligible, v_eligible_qty, null);
  end if;

  v_fee := public.ticketbro_processing_fee_cents(v_event.user_id, v_subtotal - v_discount);

  return jsonb_build_object(
    'subtotalCents', v_subtotal,
    'discountCents', v_discount,
    'feeCents', v_fee,
    'totalCents', v_subtotal - v_discount + v_fee
  );
end;
$$;

revoke all on function public.ticketbro_quote(text, jsonb, text) from public;
grant execute on function public.ticketbro_quote(text, jsonb, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Checkout (same signature as 20261233000000)
-- ---------------------------------------------------------------------------

create or replace function public.ticketbro_checkout(
  p_slug text,
  p_items jsonb,
  p_buyer_name text,
  p_buyer_email text,
  p_buyer_phone text,
  p_promo_code text,
  p_ref text,
  p_payment_provider text,
  p_payment_reference text,
  p_preview boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.ticketbro_events;
  v_is_owner boolean;
  v_is_test boolean;
  v_affiliate_id uuid;
  v_order_id uuid;
  v_item jsonb;
  v_tier public.ticketbro_tiers;
  v_qty integer;
  v_sold bigint;
  v_subtotal integer := 0;
  v_eligible integer := 0;
  v_eligible_qty integer := 0;
  v_discount integer := 0;
  v_fee integer := 0;
  v_promo public.ticketbro_promo_codes;
  v_promo_id uuid := null;
  v_promo_code text := null;
  v_tickets jsonb;
begin
  select * into v_event from public.ticketbro_events where slug = lower(p_slug) limit 1;
  if not found then
    raise exception 'This event could not be found.';
  end if;

  v_is_owner := auth.uid() is not null and v_event.user_id = auth.uid();
  if not v_event.is_published and not v_is_owner then
    raise exception 'Event not live yet.';
  end if;

  if p_buyer_name is null or btrim(p_buyer_name) = '' or p_buyer_email is null or position('@' in p_buyer_email) < 2 then
    raise exception 'Enter the buyer name and a valid email address.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Choose at least one ticket.';
  end if;

  v_is_test := (not v_event.is_published) or (v_is_owner and coalesce(p_preview, false));

  if nullif(btrim(coalesce(p_ref, '')), '') is not null then
    select a.id into v_affiliate_id
    from public.ticketbro_affiliates a
    where a.event_id = v_event.id and a.slug = lower(btrim(p_ref)) and a.is_active
    limit 1;
  end if;

  insert into public.ticketbro_orders (
    event_id, user_id, buyer_name, buyer_email, buyer_phone, payment_provider, payment_reference,
    promoter_id, is_test, status, paid_at
  ) values (
    v_event.id, v_event.user_id, btrim(p_buyer_name), btrim(p_buyer_email), coalesce(btrim(p_buyer_phone), ''),
    coalesce(nullif(p_payment_provider, ''), 'sandbox'), p_payment_reference,
    v_affiliate_id, v_is_test, 'paid', now()
  )
  returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 20 then
      raise exception 'Choose between 1 and 20 tickets per tier.';
    end if;

    select * into v_tier
    from public.ticketbro_tiers
    where id = (v_item->>'tier_id')::uuid and event_id = v_event.id
    for update;
    if not found then
      raise exception 'One of the ticket tiers is no longer available.';
    end if;

    if v_tier.is_hidden or v_tier.is_closed then
      raise exception '% is not on sale.', v_tier.name;
    end if;
    if (v_tier.sales_start is not null and now() < v_tier.sales_start)
      or (v_tier.sales_end is not null and now() > v_tier.sales_end) then
      raise exception '% sales are not open right now.', v_tier.name;
    end if;

    if v_tier.quantity_cap is not null then
      select count(*) into v_sold from public.ticketbro_issued_tickets where tier_id = v_tier.id and status = 'valid';
      if v_sold + v_qty > v_tier.quantity_cap then
        raise exception 'Only % ticket(s) left for %.', greatest(v_tier.quantity_cap - v_sold, 0), v_tier.name;
      end if;
    end if;

    insert into public.ticketbro_order_items (order_id, tier_id, quantity, unit_price_cents)
    values (v_order_id, v_tier.id, v_qty, v_tier.price_cents);

    v_subtotal := v_subtotal + v_tier.price_cents * v_qty;
  end loop;

  if nullif(btrim(coalesce(p_promo_code, '')), '') is not null then
    -- Row lock serialises concurrent redemptions so usage limits cannot be overshot.
    select * into v_promo
    from public.ticketbro_promo_codes
    where event_id = v_event.id and code = upper(btrim(p_promo_code))
    for update;
    if not found then
      raise exception 'Promo code not found.';
    end if;

    select coalesce(sum(oi.unit_price_cents * oi.quantity), 0), coalesce(sum(oi.quantity), 0)
      into v_eligible, v_eligible_qty
    from public.ticketbro_order_items oi
    where oi.order_id = v_order_id
      and (cardinality(v_promo.tier_ids) = 0 or oi.tier_id = any (v_promo.tier_ids));

    v_discount := public.ticketbro_promo_discount(v_promo, v_eligible, v_eligible_qty, p_buyer_email);

    update public.ticketbro_promo_codes set redemptions = redemptions + 1 where id = v_promo.id;
    v_promo_id := v_promo.id;
    v_promo_code := v_promo.code;
  end if;

  v_fee := public.ticketbro_processing_fee_cents(v_event.user_id, v_subtotal - v_discount);

  update public.ticketbro_orders
  set subtotal_cents = v_subtotal,
      discount_cents = v_discount,
      fee_cents = v_fee,
      total_cents = v_subtotal - v_discount + v_fee,
      promo_code_id = v_promo_id,
      promo_code = v_promo_code
  where id = v_order_id;

  insert into public.ticketbro_issued_tickets (event_id, user_id, tier_id, order_id, qr_token, holder_name, holder_email)
  select v_event.id, v_event.user_id, oi.tier_id, v_order_id,
         replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
         btrim(p_buyer_name), btrim(p_buyer_email)
  from public.ticketbro_order_items oi
  cross join lateral generate_series(1, oi.quantity) as seat
  where oi.order_id = v_order_id;

  select coalesce(jsonb_agg(jsonb_build_object(
           'qrToken', t.qr_token,
           'tierName', coalesce(ti.name, 'Ticket'),
           'holderName', t.holder_name
         ) order by t.created_at, t.id), '[]'::jsonb)
    into v_tickets
  from public.ticketbro_issued_tickets t
  left join public.ticketbro_tiers ti on ti.id = t.tier_id
  where t.order_id = v_order_id;

  return jsonb_build_object(
    'orderId', v_order_id,
    'eventTitle', v_event.title,
    'isTest', v_is_test,
    'subtotalCents', v_subtotal,
    'discountCents', v_discount,
    'feeCents', v_fee,
    'totalCents', v_subtotal - v_discount + v_fee,
    'tickets', v_tickets
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Schema reload so PostgREST sees the new columns and functions.
-- ---------------------------------------------------------------------------

NOTIFY pgrst, 'reload schema';
