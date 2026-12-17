-- TicketBro comp tickets and pass designer. Idempotent: safe to re-run.

-- 1. Organizer default pass design.
alter table public.ticketbro_events
  add column if not exists ticket_design jsonb not null default '{}'::jsonb;

-- 2. Issuance batches. Extends the existing ticketbro_issuances table (the app did not write to it before this release).
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'ticketbro_issuances' and column_name = 'pass_count')
     and not exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'ticketbro_issuances' and column_name = 'quantity') then
    alter table public.ticketbro_issuances rename column pass_count to quantity;
  end if;
end $$;

-- The old mode check blocks the new values, so drop it before migrating rows and re-add it after.
alter table public.ticketbro_issuances drop constraint if exists ticketbro_issuances_mode_check;

update public.ticketbro_issuances set mode = 'single_guest' where mode = 'email' and quantity = 1;
update public.ticketbro_issuances set mode = 'guest_batch' where mode = 'email';
update public.ticketbro_issuances set mode = 'anonymous_batch' where mode = 'anonymous';

alter table public.ticketbro_issuances
  add constraint ticketbro_issuances_mode_check check (mode in ('single_guest', 'guest_batch', 'anonymous_batch'));

alter table public.ticketbro_issuances
  add column if not exists created_by uuid references public.profiles(id) on delete set null,
  add column if not exists batch_label text not null default '',
  add column if not exists pass_label text not null default 'Complimentary',
  add column if not exists custom_note text not null default '',
  add column if not exists design_snapshot jsonb not null default '{}'::jsonb,
  add column if not exists status text not null default 'active' check (status in ('active', 'revoked'));

update public.ticketbro_issuances set created_by = user_id where created_by is null;

-- 3. Issued passes: comp flag, short code, pass metadata.
alter table public.ticketbro_issued_tickets
  add column if not exists is_comp boolean not null default false,
  add column if not exists short_code text,
  add column if not exists amount_cents integer not null default 0 check (amount_cents >= 0),
  add column if not exists holder_phone text not null default '',
  add column if not exists pass_number integer;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'ticketbro_issued_tickets_comp_amount') then
    alter table public.ticketbro_issued_tickets
      add constraint ticketbro_issued_tickets_comp_amount check (not is_comp or amount_cents = 0);
  end if;
end $$;

-- Short codes ("TB-XXXX") are unique per event. Excludes look-alike characters (0, O, 1, I, L).
create or replace function public.ticketbro_gen_short_code(p_event_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
begin
  loop
    v_code := 'TB-' || (
      select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::integer, 1), '')
      from generate_series(1, 4)
    );
    exit when not exists (
      select 1 from public.ticketbro_issued_tickets where event_id = p_event_id and short_code = v_code
    );
  end loop;
  return v_code;
end;
$$;

create or replace function public.ticketbro_issued_tickets_short_code_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.short_code is null then
    new.short_code := public.ticketbro_gen_short_code(new.event_id);
  end if;
  return new;
end;
$$;

drop trigger if exists ticketbro_issued_tickets_short_code on public.ticketbro_issued_tickets;
create trigger ticketbro_issued_tickets_short_code
  before insert on public.ticketbro_issued_tickets
  for each row execute function public.ticketbro_issued_tickets_short_code_guard();

do $$
declare
  r record;
begin
  for r in select id, event_id from public.ticketbro_issued_tickets where short_code is null loop
    update public.ticketbro_issued_tickets
       set short_code = public.ticketbro_gen_short_code(r.event_id)
     where id = r.id;
  end loop;
end $$;

alter table public.ticketbro_issued_tickets alter column short_code set not null;

create unique index if not exists ticketbro_issued_tickets_event_short_code
  on public.ticketbro_issued_tickets (event_id, short_code);

-- 4. Issue a batch of passes. Comps are issued with amount 0 and no order.
create or replace function public.ticketbro_issue_passes(
  p_event_id uuid,
  p_mode text,
  p_batch_label text,
  p_pass_label text,
  p_custom_note text,
  p_tier_id uuid,
  p_entries jsonb,
  p_design jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_event public.ticketbro_events%rowtype;
  v_issuance_id uuid;
  v_entry jsonb;
  v_ticket public.ticketbro_issued_tickets%rowtype;
  v_entry_count integer;
  v_total integer := 0;
  v_qty integer;
  v_name text;
  v_email text;
  v_phone text;
  v_pass_no integer := 0;
  v_passes jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    raise exception 'Sign in to issue passes.';
  end if;

  select * into v_event from public.ticketbro_events where id = p_event_id;
  if not found or (v_event.user_id <> v_uid and not public.is_admin()) then
    raise exception 'Event not found.';
  end if;

  if p_mode not in ('single_guest', 'guest_batch', 'anonymous_batch') then
    raise exception 'Unknown issuance mode.';
  end if;

  if p_tier_id is not null and not exists (
    select 1 from public.ticketbro_tiers where id = p_tier_id and event_id = p_event_id
  ) then
    raise exception 'That ticket tier does not belong to this event.';
  end if;

  if p_entries is null or jsonb_typeof(p_entries) <> 'array' then
    raise exception 'Add at least one pass.';
  end if;

  v_entry_count := jsonb_array_length(p_entries);
  if v_entry_count < 1 or v_entry_count > 500 then
    raise exception 'Between 1 and 500 entries per issuance.';
  end if;
  if p_mode in ('single_guest', 'anonymous_batch') and v_entry_count <> 1 then
    raise exception 'This mode takes exactly one entry.';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_entries) e
    where coalesce((e->>'quantity')::integer, 1) not between 1 and 50
  ) then
    raise exception 'Each entry needs a quantity between 1 and 50.';
  end if;

  select coalesce(sum(coalesce((e->>'quantity')::integer, 1)), 0) into v_total
  from jsonb_array_elements(p_entries) e;

  if v_total > 500 then
    raise exception 'A single issuance can create at most 500 passes.';
  end if;
  if p_mode = 'single_guest' and v_total > 10 then
    raise exception 'A single guest can receive at most 10 passes.';
  end if;

  if p_mode <> 'anonymous_batch' and exists (
    select 1 from jsonb_array_elements(p_entries) e where btrim(coalesce(e->>'name', '')) = ''
  ) then
    raise exception 'Every guest needs a name.';
  end if;

  insert into public.ticketbro_issuances (
    event_id, user_id, created_by, mode, tier_id, recipient_name, recipient_email,
    batch_label, pass_label, custom_note, quantity, design_snapshot, status
  ) values (
    p_event_id, v_event.user_id, v_uid, p_mode, p_tier_id,
    case when p_mode = 'single_guest' then btrim(p_entries->0->>'name') else '' end,
    case when p_mode = 'single_guest' then lower(btrim(coalesce(p_entries->0->>'email', ''))) else '' end,
    btrim(coalesce(p_batch_label, '')),
    coalesce(nullif(btrim(coalesce(p_pass_label, '')), ''), 'Complimentary'),
    btrim(coalesce(p_custom_note, '')),
    v_total,
    coalesce(p_design, '{}'::jsonb),
    'active'
  )
  returning id into v_issuance_id;

  for v_entry in select value from jsonb_array_elements(p_entries) loop
    v_qty := coalesce((v_entry->>'quantity')::integer, 1);
    v_name := case when p_mode = 'anonymous_batch' then '' else btrim(coalesce(v_entry->>'name', '')) end;
    v_email := case when p_mode = 'anonymous_batch' then '' else lower(btrim(coalesce(v_entry->>'email', ''))) end;
    v_phone := case when p_mode = 'anonymous_batch' then '' else btrim(coalesce(v_entry->>'phone', '')) end;

    for n in 1..v_qty loop
      v_pass_no := v_pass_no + 1;
      insert into public.ticketbro_issued_tickets (
        event_id, user_id, tier_id, issuance_id, qr_token, holder_name, holder_email, holder_phone,
        is_comp, amount_cents, pass_number
      ) values (
        p_event_id, v_event.user_id, p_tier_id, v_issuance_id,
        replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
        v_name, v_email, v_phone, true, 0, v_pass_no
      )
      returning * into v_ticket;

      v_passes := v_passes || jsonb_build_object(
        'id', v_ticket.id,
        'qrToken', v_ticket.qr_token,
        'shortCode', v_ticket.short_code,
        'holderName', v_ticket.holder_name,
        'holderEmail', v_ticket.holder_email,
        'holderPhone', v_ticket.holder_phone,
        'passNumber', v_ticket.pass_number,
        'status', v_ticket.status
      );
    end loop;
  end loop;

  return jsonb_build_object('issuanceId', v_issuance_id, 'passes', v_passes);
end;
$$;

-- 5. Revoke a batch. Unscanned passes are voided; passes already admitted stay valid.
create or replace function public.ticketbro_revoke_issuance(p_issuance_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_count integer;
begin
  select user_id into v_owner from public.ticketbro_issuances where id = p_issuance_id;
  if v_uid is null or v_owner is null or (v_owner <> v_uid and not public.is_admin()) then
    raise exception 'Pass batch not found.';
  end if;

  update public.ticketbro_issued_tickets
     set status = 'void'
   where issuance_id = p_issuance_id and status = 'valid' and checked_in_at is null;
  get diagnostics v_count = row_count;

  update public.ticketbro_issuances set status = 'revoked' where id = p_issuance_id;
  return v_count;
end;
$$;

-- 6. Revoke a single comp pass. Paid tickets are excluded; they go through refunds.
create or replace function public.ticketbro_revoke_pass(p_ticket_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_owner uuid;
begin
  select user_id into v_owner from public.ticketbro_issued_tickets
   where id = p_ticket_id and is_comp and checked_in_at is null;
  if v_uid is null or v_owner is null or (v_owner <> v_uid and not public.is_admin()) then
    raise exception 'Pass not found or already scanned.';
  end if;

  update public.ticketbro_issued_tickets set status = 'void' where id = p_ticket_id;
  return true;
end;
$$;

-- 7. Public pass lookup by QR token. Returns only the fields printed on the pass.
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
  select name into v_tier_name from public.ticketbro_tiers where id = v_t.tier_id;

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

revoke all on function public.ticketbro_issue_passes(uuid, text, text, text, text, uuid, jsonb, jsonb) from public;
revoke all on function public.ticketbro_revoke_issuance(uuid) from public;
revoke all on function public.ticketbro_revoke_pass(uuid) from public;
revoke all on function public.ticketbro_pass_by_token(text) from public;

grant execute on function public.ticketbro_issue_passes(uuid, text, text, text, text, uuid, jsonb, jsonb) to authenticated;
grant execute on function public.ticketbro_revoke_issuance(uuid) to authenticated;
grant execute on function public.ticketbro_revoke_pass(uuid) to authenticated;
grant execute on function public.ticketbro_pass_by_token(text) to anon, authenticated;

NOTIFY pgrst, 'reload schema';
