-- TicketBro ticket phases: a phase groups priced variations (General, VIP, ...) under one name and schedule.
-- Standalone tiers keep working with phase_id null. Variations inherit the phase window and visibility when
-- they leave their own sales_start / sales_end blank.

create table if not exists public.ticketbro_ticket_phases (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.ticketbro_events(id) on delete cascade,
  name text not null check (btrim(name) <> ''),
  description text not null default '',
  opens_at timestamptz,
  closes_at timestamptz,
  is_hidden boolean not null default false,
  is_closed boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ticketbro_ticket_phases_event_idx on public.ticketbro_ticket_phases (event_id, sort_order);

alter table public.ticketbro_tiers
  add column if not exists phase_id uuid references public.ticketbro_ticket_phases(id) on delete set null,
  add column if not exists description text not null default '';

create index if not exists ticketbro_tiers_phase_idx on public.ticketbro_tiers (event_id, phase_id, sort_order);

alter table public.ticketbro_ticket_phases enable row level security;

drop policy if exists "ticketbro_ticket_phases public read" on public.ticketbro_ticket_phases;
create policy "ticketbro_ticket_phases public read" on public.ticketbro_ticket_phases
  for select to anon, authenticated
  using (not is_hidden and exists (select 1 from public.ticketbro_events e where e.id = event_id and e.is_published));

drop policy if exists "ticketbro_ticket_phases owner access" on public.ticketbro_ticket_phases;
create policy "ticketbro_ticket_phases owner access" on public.ticketbro_ticket_phases
  for all
  using (exists (select 1 from public.ticketbro_events e where e.id = event_id and (e.user_id = auth.uid() or public.is_admin())))
  with check (exists (select 1 from public.ticketbro_events e where e.id = event_id and (e.user_id = auth.uid() or public.is_admin())));

grant select on public.ticketbro_ticket_phases to anon;
grant select, insert, update, delete on public.ticketbro_ticket_phases to authenticated, service_role;

-- "Phase 1 · VIP" for phased variations, or the plain tier name for standalone tiers.
create or replace function public.ticketbro_tier_display_name(p_tier_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case when p.id is null then t.name else p.name || ' · ' || t.name end
  from public.ticketbro_tiers t
  left join public.ticketbro_ticket_phases p on p.id = t.phase_id
  where t.id = p_tier_id;
$$;

-- Shared sale-window rule for quote and checkout. Phase visibility, closure and schedule apply to its variations.
create or replace function public.ticketbro_assert_tier_on_sale(p_tier public.ticketbro_tiers)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_label text := coalesce(public.ticketbro_tier_display_name(p_tier.id), p_tier.name);
  v_phase public.ticketbro_ticket_phases;
  v_start timestamptz := p_tier.sales_start;
  v_end timestamptz := p_tier.sales_end;
begin
  if p_tier.is_hidden or p_tier.is_closed then
    raise exception '% is not on sale.', v_label;
  end if;

  if p_tier.phase_id is not null then
    select * into v_phase from public.ticketbro_ticket_phases where id = p_tier.phase_id;
    if found then
      if v_phase.is_hidden or v_phase.is_closed then
        raise exception '% is not on sale.', v_label;
      end if;
      v_start := coalesce(v_start, v_phase.opens_at);
      v_end := coalesce(v_end, v_phase.closes_at);
    end if;
  end if;

  if (v_start is not null and now() < v_start) or (v_end is not null and now() > v_end) then
    raise exception '% sales are not open right now.', v_label;
  end if;
end;
$$;

-- Quote: same totals as 20261235, with phase-aware sale windows.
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

    perform public.ticketbro_assert_tier_on_sale(v_tier);

    if v_tier.quantity_cap is not null then
      select count(*) into v_sold from public.ticketbro_issued_tickets where tier_id = v_tier.id and status = 'valid';
      if v_sold + v_qty > v_tier.quantity_cap then
        raise exception 'Only % ticket(s) left for %.', greatest(v_tier.quantity_cap - v_sold, 0), coalesce(public.ticketbro_tier_display_name(v_tier.id), v_tier.name);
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

-- Checkout: same behaviour as 20261235, with phase-aware sale windows and display names on issued passes.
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

    perform public.ticketbro_assert_tier_on_sale(v_tier);

    if v_tier.quantity_cap is not null then
      select count(*) into v_sold from public.ticketbro_issued_tickets where tier_id = v_tier.id and status = 'valid';
      if v_sold + v_qty > v_tier.quantity_cap then
        raise exception 'Only % ticket(s) left for %.', greatest(v_tier.quantity_cap - v_sold, 0), coalesce(public.ticketbro_tier_display_name(v_tier.id), v_tier.name);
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
           'tierName', coalesce(public.ticketbro_tier_display_name(t.tier_id), 'Ticket'),
           'holderName', t.holder_name
         ) order by t.created_at, t.id), '[]'::jsonb)
    into v_tickets
  from public.ticketbro_issued_tickets t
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

-- Public pass lookup: tierName now carries the phase label (for example "Phase 1 · VIP").
create or replace function public.ticketbro_pass_by_token(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_t public.ticketbro_issued_tickets%rowtype;
  v_e public.ticketbro_events%rowtype;
  v_i public.ticketbro_issuances%rowtype;
  v_tier_name text;
begin
  if p_token is null or length(p_token) < 32 then
    return null;
  end if;

  select * into v_t from public.ticketbro_issued_tickets where qr_token = p_token;
  if not found then
    return null;
  end if;

  select * into v_e from public.ticketbro_events where id = v_t.event_id;
  select * into v_i from public.ticketbro_issuances where id = v_t.issuance_id;
  v_tier_name := public.ticketbro_tier_display_name(v_t.tier_id);

  return jsonb_build_object(
    'status', v_t.status,
    'isComp', v_t.is_comp,
    'holderName', v_t.holder_name,
    'passNumber', v_t.pass_number,
    'passTotal', v_i.quantity,
    'shortCode', v_t.short_code,
    'qrToken', v_t.qr_token,
    'passLabel', coalesce(nullif(v_i.pass_label, ''), 'Pass'),
    'customNote', coalesce(v_i.custom_note, ''),
    'tierName', coalesce(v_tier_name, ''),
    'design', coalesce(nullif(v_i.design_snapshot, '{}'::jsonb), v_e.ticket_design, '{}'::jsonb),
    'event', jsonb_build_object(
      'title', v_e.title,
      'startsAt', v_e.starts_at,
      'endsAt', v_e.ends_at,
      'venueName', v_e.venue_name,
      'venueAddress', v_e.venue_address,
      'posterUrl', v_e.poster_url,
      'organizerLogoUrl', v_e.organizer_logo_url,
      'venueLogoUrl', v_e.venue_logo_url,
      'organizerLogoInvert', v_e.organizer_logo_invert,
      'venueLogoInvert', v_e.venue_logo_invert
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Schema reload so PostgREST sees the new table, columns and functions.
-- ---------------------------------------------------------------------------

NOTIFY pgrst, 'reload schema';
