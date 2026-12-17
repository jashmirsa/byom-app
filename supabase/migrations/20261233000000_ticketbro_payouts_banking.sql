-- TicketBro Payouts & Banking.
-- Settlement bank profiles, organizer payout requests, promoter commission payouts, and a 0% TicketBro platform fee.
-- Buyers may pay an optional processing fee (2.9% + R1.00) that is computed server-side in quote and checkout.
-- Idempotent: safe to run more than once. Ends with a PostgREST schema reload.

-- ---------------------------------------------------------------------------
-- 1. Settlement bank profiles (table created by 20261227000000_ticketbro.sql)
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ticketbro_payout_profiles' and column_name = 'registration_number')
     and not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ticketbro_payout_profiles' and column_name = 'id_or_reg_number') then
    alter table public.ticketbro_payout_profiles rename column registration_number to id_or_reg_number;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ticketbro_payout_profiles' and column_name = 'branch_code')
     and not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ticketbro_payout_profiles' and column_name = 'bank_code') then
    alter table public.ticketbro_payout_profiles rename column branch_code to bank_code;
  end if;
end $$;

alter table public.ticketbro_payout_profiles
  add column if not exists id_or_reg_number text not null default '',
  add column if not exists bank_code text not null default '',
  add column if not exists account_type text not null default 'cheque',
  add column if not exists payout_mode text not null default 'direct_bank',
  add column if not exists paystack_subaccount_code text,
  add column if not exists pass_gateway_fee_to_buyer boolean not null default true;

alter table public.ticketbro_payout_profiles alter column verification_status set default 'pending';
update public.ticketbro_payout_profiles set verification_status = lower(verification_status) where verification_status in ('Pending', 'Approved');
alter table public.ticketbro_payout_profiles drop constraint if exists ticketbro_payout_profiles_entity_type_check;
alter table public.ticketbro_payout_profiles add constraint ticketbro_payout_profiles_entity_type_check
  check (entity_type in ('sole_proprietor', 'company'));

alter table public.ticketbro_payout_profiles drop constraint if exists ticketbro_payout_profiles_verification_status_check;
alter table public.ticketbro_payout_profiles add constraint ticketbro_payout_profiles_verification_status_check
  check (verification_status in ('unverified', 'pending', 'approved'));

alter table public.ticketbro_payout_profiles drop constraint if exists ticketbro_payout_profiles_account_type_check;
alter table public.ticketbro_payout_profiles add constraint ticketbro_payout_profiles_account_type_check
  check (account_type in ('cheque', 'savings', 'transmission'));

alter table public.ticketbro_payout_profiles drop constraint if exists ticketbro_payout_profiles_payout_mode_check;
alter table public.ticketbro_payout_profiles add constraint ticketbro_payout_profiles_payout_mode_check
  check (payout_mode in ('direct_bank', 'own_gateway'));

alter table public.ticketbro_payout_profiles drop constraint if exists ticketbro_payout_profiles_account_number_check;
alter table public.ticketbro_payout_profiles add constraint ticketbro_payout_profiles_account_number_check
  check (account_number ~ '^[0-9]*$');

alter table public.ticketbro_payout_profiles drop constraint if exists ticketbro_payout_profiles_bank_code_check;
alter table public.ticketbro_payout_profiles add constraint ticketbro_payout_profiles_bank_code_check
  check (bank_code ~ '^[0-9]*$');

-- Verification status and the Paystack subaccount code are server-managed and cannot be set by owners.
-- Changing any bank detail resets verification to pending and clears the subaccount so it is re-approved.
create or replace function public.ticketbro_payout_profile_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role' or public.is_admin() then
    new.updated_at := now();
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.verification_status := 'pending';
    new.paystack_subaccount_code := null;
  elsif (new.account_holder_name, new.id_or_reg_number, new.bank_name, new.bank_code, new.account_type, new.account_number)
        is distinct from (old.account_holder_name, old.id_or_reg_number, old.bank_name, old.bank_code, old.account_type, old.account_number) then
    new.verification_status := 'pending';
    new.paystack_subaccount_code := null;
  else
    new.verification_status := old.verification_status;
    new.paystack_subaccount_code := old.paystack_subaccount_code;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists ticketbro_payout_profile_guard on public.ticketbro_payout_profiles;
create trigger ticketbro_payout_profile_guard
  before insert or update on public.ticketbro_payout_profiles
  for each row execute function public.ticketbro_payout_profile_guard();

-- ---------------------------------------------------------------------------
-- 2. Promoter payout details and paid-to-date tracking (table: ticketbro_affiliates)
-- ---------------------------------------------------------------------------

alter table public.ticketbro_affiliates
  add column if not exists payout_bank_name text not null default '',
  add column if not exists payout_account_number text not null default '',
  add column if not exists payout_branch_code text not null default '',
  add column if not exists commission_paid_cents bigint not null default 0;

alter table public.ticketbro_affiliates drop constraint if exists ticketbro_affiliates_commission_paid_check;
alter table public.ticketbro_affiliates add constraint ticketbro_affiliates_commission_paid_check
  check (commission_paid_cents >= 0);

-- Only ticketbro_mark_promoter_paid (or a privileged role) may change commission_paid_cents.
create or replace function public.ticketbro_affiliate_paid_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.commission_paid_cents is distinct from old.commission_paid_cents
     and coalesce(current_setting('ticketbro.payout_rpc', true), '') <> 'on'
     and coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
     and not public.is_admin() then
    raise exception 'Promoter payouts are recorded with Mark as Paid.';
  end if;
  return new;
end $$;

drop trigger if exists ticketbro_affiliate_paid_guard on public.ticketbro_affiliates;
create trigger ticketbro_affiliate_paid_guard
  before update on public.ticketbro_affiliates
  for each row execute function public.ticketbro_affiliate_paid_guard();

-- ---------------------------------------------------------------------------
-- 3. Payout ledger (organizer and promoter payouts). Written only by RPCs.
-- ---------------------------------------------------------------------------

create table if not exists public.ticketbro_payout_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_id uuid references public.ticketbro_events(id) on delete set null,
  payout_type text not null default 'organizer' check (payout_type in ('organizer', 'promoter_commission')),
  recipient_name text not null default '',
  recipient_bank_summary text not null default '',
  gross_cents bigint not null default 0 check (gross_cents >= 0),
  ticketbro_fee_cents bigint not null default 0 check (ticketbro_fee_cents = 0),
  gateway_fee_cents bigint not null default 0 check (gateway_fee_cents >= 0),
  promoter_commission_cents bigint not null default 0 check (promoter_commission_cents >= 0),
  net_payout_cents bigint not null check (net_payout_cents >= 0),
  status text not null default 'pending' check (status in ('pending', 'processing', 'paid', 'failed')),
  reference text not null default '',
  requested_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists ticketbro_payout_requests_user_idx on public.ticketbro_payout_requests (user_id, requested_at desc);

alter table public.ticketbro_payout_requests enable row level security;

drop policy if exists "ticketbro_payout_requests owner read" on public.ticketbro_payout_requests;
create policy "ticketbro_payout_requests owner read" on public.ticketbro_payout_requests
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

grant select on public.ticketbro_payout_requests to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Helpers (not callable by clients)
-- ---------------------------------------------------------------------------

-- Processing fee: 2.9% of the post-discount ticket total, plus R1.00, when the organizer passes it to the buyer.
create or replace function public.ticketbro_processing_fee_cents(p_user_id uuid, p_base integer)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select case
           when p_base <= 0 then 0
           when not coalesce((select p.pass_gateway_fee_to_buyer from public.ticketbro_payout_profiles p where p.user_id = p_user_id), true) then 0
           else round(p_base * 0.029)::integer + 100
         end;
$$;

revoke all on function public.ticketbro_processing_fee_cents(uuid, integer) from public, anon, authenticated;

-- Commission earned by one promoter link, from paid non-test orders. Matches commissionCents() in money.js.
create or replace function public.ticketbro_affiliate_earned_cents(p_affiliate_id uuid)
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(
           case
             when a.commission_type = 'fixed' then a.commission_value::bigint * oi.quantity
             else round(oi.unit_price_cents::numeric * oi.quantity * a.commission_value / 10000)::bigint
           end
         ), 0)
  from public.ticketbro_affiliates a
  join public.ticketbro_orders o on o.promoter_id = a.id and o.status = 'paid' and not o.is_test
  join public.ticketbro_order_items oi on oi.order_id = o.id
  where a.id = p_affiliate_id;
$$;

revoke all on function public.ticketbro_affiliate_earned_cents(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Owner RPCs. All amounts are computed server-side. Clients cannot supply them.
-- ---------------------------------------------------------------------------

create or replace function public.ticketbro_payout_balance(p_event_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_gross bigint;
  v_fee bigint;
  v_commission bigint;
  v_promoter_paid bigint;
  v_paid bigint;
  v_open bigint;
  v_available bigint;
begin
  if v_user is null then
    raise exception 'Sign in to view payouts.';
  end if;

  select coalesce(sum(o.total_cents - o.fee_cents), 0), coalesce(sum(o.fee_cents), 0)
    into v_gross, v_fee
  from public.ticketbro_orders o
  where o.user_id = v_user and o.status = 'paid' and not o.is_test
    and (p_event_id is null or o.event_id = p_event_id);

  select coalesce(sum(public.ticketbro_affiliate_earned_cents(a.id)), 0), coalesce(sum(a.commission_paid_cents), 0)
    into v_commission, v_promoter_paid
  from public.ticketbro_affiliates a
  where a.user_id = v_user and (p_event_id is null or a.event_id = p_event_id);

  select coalesce(sum(r.net_payout_cents) filter (where r.status = 'paid'), 0),
         coalesce(sum(r.net_payout_cents) filter (where r.status in ('pending', 'processing')), 0)
    into v_paid, v_open
  from public.ticketbro_payout_requests r
  where r.user_id = v_user and r.payout_type = 'organizer'
    and (p_event_id is null or r.event_id = p_event_id);

  v_available := greatest(v_gross - v_commission - v_paid - v_open, 0);

  return jsonb_build_object(
    'grossCents', v_gross,
    'processingFeeCents', v_fee,
    'ticketbroFeeCents', 0,
    'promoterCommissionCents', v_commission,
    'promoterCommissionsOwedCents', greatest(v_commission - v_promoter_paid, 0),
    'totalPaidOutCents', v_paid,
    'pendingPayoutCents', v_open,
    'availableCents', v_available
  );
end $$;

create or replace function public.ticketbro_request_payout(p_event_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_profile public.ticketbro_payout_profiles;
  v_balance jsonb;
  v_available bigint;
  v_commission bigint;
  v_id uuid;
begin
  if v_user is null then
    raise exception 'Sign in to request a payout.';
  end if;

  -- Serialise concurrent requests so two clicks cannot both spend the same balance.
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));

  select * into v_profile from public.ticketbro_payout_profiles where user_id = v_user;
  if not found or v_profile.account_number = '' or v_profile.account_holder_name = '' or v_profile.bank_name = '' then
    raise exception 'Save your settlement bank details before requesting a payout.';
  end if;

  v_balance := public.ticketbro_payout_balance(p_event_id);
  v_available := (v_balance->>'availableCents')::bigint;
  v_commission := (v_balance->>'promoterCommissionCents')::bigint;
  if v_available <= 0 then
    raise exception 'There is no available balance to pay out.';
  end if;

  insert into public.ticketbro_payout_requests (
    user_id, event_id, payout_type, recipient_name, recipient_bank_summary,
    gross_cents, ticketbro_fee_cents, gateway_fee_cents, promoter_commission_cents, net_payout_cents, status, reference
  ) values (
    v_user, p_event_id, 'organizer', v_profile.account_holder_name,
    v_profile.bank_name || ' •••• ' || right(v_profile.account_number, 4),
    v_available + v_commission, 0, 0, v_commission, v_available, 'pending',
    'PO-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))
  )
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'netPayoutCents', v_available);
end $$;

create or replace function public.ticketbro_promoter_payouts(p_event_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_rows jsonb;
begin
  if v_user is null then
    raise exception 'Sign in to view payouts.';
  end if;
  if not exists (select 1 from public.ticketbro_events e where e.id = p_event_id and (e.user_id = v_user or public.is_admin())) then
    raise exception 'Not allowed.';
  end if;

  select coalesce(jsonb_agg(x.row_json order by x.created_at), '[]'::jsonb)
    into v_rows
  from (
    select a.created_at,
           jsonb_build_object(
             'affiliateId', a.id,
             'promoterName', a.promoter_name,
             'commissionType', a.commission_type,
             'commissionValue', a.commission_value,
             'tickets', t.tickets,
             'earnedCents', public.ticketbro_affiliate_earned_cents(a.id),
             'paidCents', a.commission_paid_cents,
             'owedCents', greatest(public.ticketbro_affiliate_earned_cents(a.id) - a.commission_paid_cents, 0)
           ) as row_json
    from public.ticketbro_affiliates a
    cross join lateral (
      select coalesce(sum(oi.quantity), 0)::bigint as tickets
      from public.ticketbro_orders o
      join public.ticketbro_order_items oi on oi.order_id = o.id
      where o.promoter_id = a.id and o.status = 'paid' and not o.is_test
    ) t
    where a.event_id = p_event_id
  ) x;

  return v_rows;
end $$;

create or replace function public.ticketbro_mark_promoter_paid(p_affiliate_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_aff public.ticketbro_affiliates;
  v_owed bigint;
  v_sales bigint;
  v_id uuid;
begin
  if v_user is null then
    raise exception 'Sign in to record payouts.';
  end if;

  select * into v_aff from public.ticketbro_affiliates where id = p_affiliate_id for update;
  if not found or (v_aff.user_id <> v_user and not public.is_admin()) then
    raise exception 'Not allowed.';
  end if;

  v_owed := greatest(public.ticketbro_affiliate_earned_cents(v_aff.id) - v_aff.commission_paid_cents, 0);
  if v_owed <= 0 then
    raise exception 'Nothing is owed to this promoter right now.';
  end if;

  select coalesce(sum(o.total_cents - o.fee_cents), 0) into v_sales
  from public.ticketbro_orders o
  where o.promoter_id = v_aff.id and o.status = 'paid' and not o.is_test;

  perform set_config('ticketbro.payout_rpc', 'on', true);
  update public.ticketbro_affiliates
     set commission_paid_cents = commission_paid_cents + v_owed
   where id = v_aff.id;

  insert into public.ticketbro_payout_requests (
    user_id, event_id, payout_type, recipient_name, recipient_bank_summary,
    gross_cents, promoter_commission_cents, net_payout_cents, status, reference, paid_at
  ) values (
    v_aff.user_id, v_aff.event_id, 'promoter_commission', v_aff.promoter_name,
    case when v_aff.payout_account_number <> ''
         then coalesce(nullif(v_aff.payout_bank_name, ''), 'Bank') || ' •••• ' || right(v_aff.payout_account_number, 4)
         else 'No bank details' end,
    v_sales, v_owed, v_owed, 'paid',
    'PRM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)), now()
  )
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'amountCents', v_owed);
end $$;

grant execute on function public.ticketbro_payout_balance(uuid) to authenticated;
grant execute on function public.ticketbro_request_payout(uuid) to authenticated;
grant execute on function public.ticketbro_promoter_payouts(uuid) to authenticated;
grant execute on function public.ticketbro_mark_promoter_paid(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Quote and checkout with the processing fee. Total = subtotal - discount + fee.
--    Signatures and validation match 20261228000000 and 20261229000000 exactly.
--    Quote and checkout compute the fee the same way, so the charged amount matches the stored order.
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
      raise exception 'That promo code is not valid.';
    end if;
    if (v_promo.valid_from is not null and now() < v_promo.valid_from)
      or (v_promo.valid_until is not null and now() > v_promo.valid_until) then
      raise exception 'That promo code is not active right now.';
    end if;
    if v_promo.max_redemptions is not null and v_promo.redemptions >= v_promo.max_redemptions then
      raise exception 'That promo code has been fully redeemed.';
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
    end if;
  end loop;

  if v_has_promo then
    if v_eligible = 0 then
      raise exception 'That promo code does not apply to the tickets selected.';
    end if;
    v_discount := least(
      case when v_promo.discount_type = 'percent' then floor(v_eligible * v_promo.discount_value / 100.0)::integer
           else v_promo.discount_value end,
      v_eligible
    );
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
  v_fee integer := 0;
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

  v_fee := public.ticketbro_processing_fee_cents(v_event.user_id, v_subtotal - v_discount);

  update public.ticketbro_orders
  set subtotal_cents = v_subtotal,
      discount_cents = v_discount,
      fee_cents = v_fee,
      total_cents = v_subtotal - v_discount + v_fee,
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
    'feeCents', v_fee,
    'totalCents', v_subtotal - v_discount + v_fee,
    'tickets', v_tickets
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Schema reload so PostgREST sees the new tables, columns and functions.
-- ---------------------------------------------------------------------------

NOTIFY pgrst, 'reload schema';
