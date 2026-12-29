begin;
alter table public.membership_applications
  add column if not exists auth_user_id uuid references auth.users(id) on delete set null;
create unique index if not exists membership_applications_auth_user_id_unique
  on public.membership_applications(auth_user_id) where auth_user_id is not null;
create or replace function public.cc_find_auth_account(p_application_id uuid)
returns table(user_id uuid, confirmed boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, (u.email_confirmed_at is not null)
  from public.membership_applications a
  join auth.users u on lower(trim(u.email)) = lower(trim(a.email))
  where a.id = p_application_id and a.status = 'approved'
    and u.deleted_at is null and not coalesce(u.is_anonymous, false);
$$;
revoke all on function public.cc_find_auth_account(uuid) from public, anon, authenticated;
grant execute on function public.cc_find_auth_account(uuid) to service_role;
commit;
