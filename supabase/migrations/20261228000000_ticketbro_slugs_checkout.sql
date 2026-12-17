-- TicketBro follow-up: optional text fields default to '' (fixes the website_url save error),
-- case-insensitive unique event slugs, test-order flag, and the public checkout RPCs.

alter table public.ticketbro_events
  alter column website_url drop not null,
  alter column website_url set default '',
  alter column poster_url drop not null,
  alter column poster_url set default '',
  alter column description_html drop not null,
  alter column description_html set default '',
  alter column venue_name drop not null,
  alter column venue_name set default '',
  alter column venue_address drop not null,
  alter column venue_address set default '';

create unique index if not exists ticketbro_events_slug_lower_idx on public.ticketbro_events (lower(slug));

alter table public.ticketbro_orders add column if not exists is_test boolean not null default false;
create index if not exists ticketbro_orders_test_idx on public.ticketbro_orders (event_id) where is_test;

-- Lets the editor check slug availability across all users. RLS would otherwise hide other owners' events.
create or replace function public.ticketbro_slug_available(p_slug text, p_event_id uuid default null)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (
    select 1 from public.ticketbro_events e
    where lower(e.slug) = lower(p_slug)
      and (p_event_id is null or e.id <> p_event_id)
  );
$$;

-- Sold counts per tier for the public page. Anonymous visitors cannot read issued tickets directly.
create or replace function public.ticketbro_tier_sold_counts(p_slug text)
returns table (tier_id uuid, sold bigint)
language sql
stable
security definer
set search_path = public
as $$
  select t.tier_id, count(*)::bigint
  from public.ticketbro_issued_tickets t
  join public.ticketbro_events e on e.id = t.event_id
  where e.slug = lower(p_slug)
    and t.tier_id is not null
    and t.status = 'valid'
    and (e.is_published or e.user_id = auth.uid())
  group by t.tier_id;
$$;

-- Checkout: validates tiers, sale windows, capacity and promo codes under row locks, then writes the
-- order, its items and one QR ticket per seat. Prices are always read from the database.
-- Orders are flagged is_test when the event is a draft, or when the owner runs a preview checkout.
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
  v_discount integer := 0;
  v_promo public.ticketbro_promo_codes;
  v_promo_id uuid := null;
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
    select * into v_promo
    from public.ticketbro_promo_codes
    where event_id = v_event.id and code = upper(btrim(p_promo_code))
    for update;
    if not found then
      raise exception 'That promo code is not valid.';
    end if;
    if (v_promo.valid_from is not null and now() < v_promo.valid_from)
      or (v_promo.valid_until is not null and now() > v_promo.valid_until) then
      raise exception 'That promo code is not active right now.';
    end if;
    if v_promo.max_redemptions is not null and v_promo.redemptions >= v_promo.max_redemptions then
      raise exception 'That promo code has been fully redeemed.';
    end if;

    select coalesce(sum(oi.unit_price_cents * oi.quantity), 0) into v_eligible
    from public.ticketbro_order_items oi
    where oi.order_id = v_order_id
      and (cardinality(v_promo.tier_ids) = 0 or oi.tier_id = any (v_promo.tier_ids));
    if v_eligible = 0 then
      raise exception 'That promo code does not apply to the tickets selected.';
    end if;

    v_discount := least(
      case when v_promo.discount_type = 'percent' then floor(v_eligible * v_promo.discount_value / 100.0)::integer
           else v_promo.discount_value end,
      v_eligible
    );
    update public.ticketbro_promo_codes set redemptions = redemptions + 1 where id = v_promo.id;
    v_promo_id := v_promo.id;
  end if;

  update public.ticketbro_orders
  set subtotal_cents = v_subtotal,
      discount_cents = v_discount,
      total_cents = v_subtotal - v_discount,
      promo_code_id = v_promo_id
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
    'totalCents', v_subtotal - v_discount,
    'tickets', v_tickets
  );
end;
$$;

-- Removes preview orders, their tickets, and the promo redemptions they used. Owners and admins only.
create or replace function public.ticketbro_clear_test_orders(p_event_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if not exists (
    select 1 from public.ticketbro_events e
    where e.id = p_event_id and (e.user_id = auth.uid() or public.is_admin())
  ) then
    raise exception 'Not allowed.';
  end if;

  update public.ticketbro_promo_codes p
  set redemptions = greatest(p.redemptions - used.n, 0)
  from (
    select promo_code_id, count(*)::integer as n
    from public.ticketbro_orders
    where event_id = p_event_id and is_test and promo_code_id is not null
    group by promo_code_id
  ) used
  where p.id = used.promo_code_id;

  delete from public.ticketbro_issued_tickets
  where order_id in (select id from public.ticketbro_orders where event_id = p_event_id and is_test);

  with removed as (
    delete from public.ticketbro_orders where event_id = p_event_id and is_test returning id
  )
  select count(*)::integer into v_count from removed;

  return v_count;
end;
$$;

revoke all on function public.ticketbro_slug_available(text, uuid) from public;
revoke all on function public.ticketbro_tier_sold_counts(text) from public;
revoke all on function public.ticketbro_checkout(text, jsonb, text, text, text, text, text, text, text, boolean) from public;
revoke all on function public.ticketbro_clear_test_orders(uuid) from public;

grant execute on function public.ticketbro_slug_available(text, uuid) to anon, authenticated;
grant execute on function public.ticketbro_tier_sold_counts(text) to anon, authenticated;
grant execute on function public.ticketbro_checkout(text, jsonb, text, text, text, text, text, text, text, boolean) to anon, authenticated;
grant execute on function public.ticketbro_clear_test_orders(uuid) to authenticated;
