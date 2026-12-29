begin;
-- Private editable profile, separate from the original application.
create table if not exists public.member_profiles (
  application_id uuid not null references public.membership_applications(id) on delete cascade,
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 2 and 120),
  location text not null check (char_length(btrim(location)) between 2 and 150),
  creative_discipline text not null check (creative_discipline in ('Design','Media','Content Creation','Technology','Music and Arts','Creative Business','Other')),
  experience_level text not null check (experience_level in ('Beginner','Intermediate','Experienced')),
  phone text not null default '' check (char_length(phone) <= 40),
  instagram_username text not null default '' check (char_length(instagram_username) <= 100),
  portfolio_url text not null default '' check (char_length(portfolio_url) <= 500),
  bio text not null default '' check (char_length(bio) <= 600),
  updated_at timestamptz not null default now(),
  primary key (application_id, auth_user_id)
);
create index if not exists cc_member_profiles_auth_user_idx on public.member_profiles(auth_user_id);
alter table public.member_profiles enable row level security;
revoke all on public.member_profiles from public, anon, authenticated;
grant select, insert, update on public.member_profiles to service_role;

-- Invoker function reruns the membership check at write time. Only the trusted
-- server can call it. Identity is taken from the verified session, never the form.
create or replace function public.cc_save_member_profile(
  p_application_id uuid, p_auth_user_id uuid, p_display_name text, p_location text,
  p_creative_discipline text, p_experience_level text, p_phone text,
  p_instagram_username text, p_portfolio_url text, p_bio text
) returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare n integer;
begin
  insert into public.member_profiles (
    application_id, auth_user_id, display_name, location, creative_discipline,
    experience_level, phone, instagram_username, portfolio_url, bio, updated_at
  )
  select a.id, a.auth_user_id, p_display_name, p_location, p_creative_discipline,
    p_experience_level, p_phone, p_instagram_username, p_portfolio_url, p_bio, now()
  from public.membership_applications a
  where a.id = p_application_id and a.auth_user_id = p_auth_user_id and a.status = 'approved'
  on conflict (application_id, auth_user_id) do update set
    display_name = excluded.display_name, location = excluded.location,
    creative_discipline = excluded.creative_discipline, experience_level = excluded.experience_level,
    phone = excluded.phone, instagram_username = excluded.instagram_username,
    portfolio_url = excluded.portfolio_url, bio = excluded.bio, updated_at = now();
  get diagnostics n = row_count;
  return n = 1;
end;
$$;
revoke all on function public.cc_save_member_profile(uuid, uuid, text, text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.cc_save_member_profile(uuid, uuid, text, text, text, text, text, text, text, text) to service_role;
commit;
