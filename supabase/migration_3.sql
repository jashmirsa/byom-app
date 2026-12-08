-- Migration 3: table privileges.
-- The schema defines RLS policies but no table grants, so PostgREST returns
-- "permission denied" (42501) before RLS is evaluated. RLS remains the access control.

grant usage on schema public to anon, authenticated;

-- Anonymous read paths: public card, platform settings gate, login/card pages.
grant select on public.profiles, public.press_kits, public.rate_cards, public.platform_settings to anon;

-- Public booking enquiries (RLS policy notifications_booking_enquiry limits the insert).
grant insert on public.notifications to anon;

-- Public card gig count (security definer function).
grant execute on function public.upcoming_gig_count(uuid) to anon, authenticated;

-- Signed-in users: table access is still filtered by the owner/admin RLS policies.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
