-- Removes the hardcoded owner email from the sign-up trigger. New accounts are always created as pending users.
-- To promote an account to admin, update its profiles row by id (role = 'admin', status = 'approved', is_verified as needed).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (
    id, username, display_name, account_type, city, booking_email,
    role, status, is_verified
  )
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'username', ''),
    coalesce(new.raw_user_meta_data ->> 'display_name', ''),
    coalesce(new.raw_user_meta_data ->> 'account_type', 'dj'),
    coalesce(new.raw_user_meta_data ->> 'city', ''),
    coalesce(new.raw_user_meta_data ->> 'booking_email', new.email),
    'user',
    'pending',
    false
  );
  return new;
end;
$$;
