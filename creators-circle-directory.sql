begin;
-- All existing and new member profiles remain private unless explicitly opted in.
alter table public.member_profiles
  add column if not exists directory_visible boolean not null default false;

create or replace function public.cc_set_directory_visibility(
  p_application_id uuid, p_auth_user_id uuid, p_visible boolean
) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare n integer;
begin
  update public.member_profiles p
    set directory_visible = p_visible
    from public.membership_applications a
    where p.application_id = p_application_id
      and p.auth_user_id = p_auth_user_id
      and a.id = p.application_id and a.auth_user_id = p.auth_user_id
      and a.status = 'approved';
  get diagnostics n = row_count;
  return n = 1;
end;
$$;
revoke all on function public.cc_set_directory_visibility(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.cc_set_directory_visibility(uuid, uuid, boolean) to service_role;

-- Return only the creative fields members consent to share. Never return
-- contact details, application IDs, account IDs or original applications.
create or replace function public.cc_list_directory(
  p_application_id uuid, p_auth_user_id uuid,
  p_search text default '', p_discipline text default '',
  p_offset integer default 0
) returns table (
  display_name text, creative_discipline text, experience_level text,
  bio text, instagram_username text, portfolio_url text
)
language sql stable security invoker set search_path = ''
as $$
  select p.display_name, p.creative_discipline, p.experience_level,
         p.bio, p.instagram_username, p.portfolio_url
  from public.member_profiles p
  join public.membership_applications a
    on a.id = p.application_id and a.auth_user_id = p.auth_user_id
  where p.directory_visible is true and a.status = 'approved'
    and exists (
      select 1 from public.membership_applications viewer
      where viewer.id = p_application_id
        and viewer.auth_user_id = p_auth_user_id
        and viewer.status = 'approved'
    )
    and (coalesce(p_discipline, '') = '' or p.creative_discipline = p_discipline)
    and (coalesce(p_search, '') = ''
      or strpos(lower(p.display_name), lower(left(p_search, 100))) > 0
      or strpos(lower(p.creative_discipline), lower(left(p_search, 100))) > 0
      or strpos(lower(p.bio), lower(left(p_search, 100))) > 0)
  order by lower(p.display_name), p.application_id, p.auth_user_id
  limit 25 offset greatest(0, least(coalesce(p_offset, 0), 24000));
$$;
revoke all on function public.cc_list_directory(uuid, uuid, text, text, integer) from public, anon, authenticated;
grant execute on function public.cc_list_directory(uuid, uuid, text, text, integer) to service_role;

create index if not exists cc_member_profiles_directory_idx
  on public.member_profiles (lower(display_name), application_id, auth_user_id)
  where directory_visible is true;
commit;
