-- Guest email de-duplication. Emails are stored trimmed and lowercase; the most recent row per email is kept.

-- 1. Normalise stored emails before grouping.
update public.guestlist_contacts
set email = lower(trim(email))
where email is not null and email <> lower(trim(email));

update public.guestlist_entries
set guest_email = lower(trim(guest_email))
where guest_email <> lower(trim(guest_email));

-- 2. Bin: carry the latest invite time onto the kept row, then remove older duplicates per owner.
with ranked as (
  select
    id,
    row_number() over (partition by user_id, email order by created_at desc, id desc) as rn,
    max(last_invited_at) over (partition by user_id, email) as latest_invited
  from public.guestlist_contacts
  where trim(coalesce(email, '')) <> ''
)
update public.guestlist_contacts c
set last_invited_at = r.latest_invited
from ranked r
where c.id = r.id and r.rn = 1 and c.last_invited_at is distinct from r.latest_invited;

with ranked as (
  select
    id,
    row_number() over (partition by user_id, email order by created_at desc, id desc) as rn
  from public.guestlist_contacts
  where trim(coalesce(email, '')) <> ''
)
delete from public.guestlist_contacts c
using ranked r
where c.id = r.id and r.rn > 1;

-- 3. Roster: keep the most recent entry per guest email on each gig.
delete from public.guestlist_entries e
using (
  select
    id,
    row_number() over (partition by gig_id, guest_email order by created_at desc, id desc) as rn
  from public.guestlist_entries
  where trim(guest_email) <> ''
) r
where e.id = r.id and r.rn > 1;

-- 4. Bin default +1s, saved with each guest profile.
alter table public.guestlist_contacts
  add column if not exists default_plus_ones integer not null default 0 check (default_plus_ones between 0 and 20);

-- 5. Enforce one profile per email per owner, and one roster entry per email per gig.
create unique index if not exists guestlist_contacts_user_email_key
  on public.guestlist_contacts (user_id, lower(trim(email)))
  where trim(coalesce(email, '')) <> '';

create unique index if not exists guestlist_entries_gig_email_key
  on public.guestlist_entries (gig_id, lower(trim(guest_email)))
  where trim(guest_email) <> '';
