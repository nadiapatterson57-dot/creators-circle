-- Run once in Supabase SQL Editor after the membership / Auth linking migration.
begin;
create table if not exists public.cc_membership_cards (
  application_id uuid primary key references public.membership_applications(id) on delete cascade,
  user_id uuid unique not null references auth.users(id) on delete cascade,
  member_no text unique not null default ('CC-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
  scan_key uuid unique not null default gen_random_uuid(),
  issued_at timestamptz not null default now(),
  enabled boolean not null default true
);
alter table public.cc_membership_cards enable row level security;
revoke all on public.cc_membership_cards from public, anon, authenticated, service_role;
grant select on public.cc_membership_cards to service_role;

-- Lock the application before a change. Old forms cannot replace a newer code.
create or replace function public.cc_card_change(p_app uuid,p_user uuid,p_action text,p_expected uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  perform 1 from public.membership_applications a join auth.users u on u.id=a.auth_user_id
    where a.id=p_app and a.auth_user_id=p_user and a.status='approved'
      and u.deleted_at is null and u.email_confirmed_at is not null
      and lower(trim(a.email))=lower(trim(u.email)) for update of a;
  if not found then return false; end if;
  if p_action='issue' and p_expected is null then
    insert into public.cc_membership_cards(application_id,user_id) values(p_app,p_user)
      on conflict do nothing;
    return found;
  elsif p_action in ('replace','disable') and p_expected is not null then
    update public.cc_membership_cards
      set scan_key=gen_random_uuid(),enabled=(p_action='replace'),
          issued_at=case when p_action='replace' then now() else issued_at end
      where application_id=p_app and user_id=p_user and scan_key=p_expected;
    return found;
  end if;
  return false;
end; $$;

-- A suspended or relinked membership cannot silently reactivate an old copy.
create or replace function public.cc_card_invalidate()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.auth_user_id is distinct from old.auth_user_id then
    delete from public.cc_membership_cards where application_id=old.id;
  elsif new.status is distinct from 'approved' and old.status='approved' then
    update public.cc_membership_cards set enabled=false,scan_key=gen_random_uuid()
      where application_id=old.id;
  end if;
  return new;
end; $$;
drop trigger if exists cc_card_membership_update on public.membership_applications;
create trigger cc_card_membership_update after update of status,auth_user_id
on public.membership_applications for each row execute function public.cc_card_invalidate();

-- Intentionally minimal response. No email, phone, UUID, photo or full name.
create or replace function public.cc_card_verify(p_key uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('number',c.member_no,'initials',
    upper(left(split_part(trim(a.full_name),' ',1),1) || left(split_part(trim(a.full_name),' ',2),1)))
  from public.cc_membership_cards c
  join public.membership_applications a on a.id=c.application_id and a.auth_user_id=c.user_id
  join auth.users u on u.id=c.user_id
  where c.scan_key=p_key and c.enabled and a.status='approved'
    and u.deleted_at is null and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until<=now())
    and lower(trim(u.email))=lower(trim(a.email));
$$;
revoke all on function public.cc_card_invalidate() from public,anon,authenticated;
revoke all on function public.cc_card_change(uuid,uuid,text,uuid) from public,anon,authenticated;
revoke all on function public.cc_card_verify(uuid) from public,anon,authenticated;
grant execute on function public.cc_card_change(uuid,uuid,text,uuid) to service_role;
grant execute on function public.cc_card_verify(uuid) to service_role;
notify pgrst,'reload schema';
commit;
