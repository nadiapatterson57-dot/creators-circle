begin;
alter table public.community_events
  add column if not exists registration_enabled boolean not null default false,
  add column if not exists capacity integer;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'cc_event_capacity_check' and conrelid = 'public.community_events'::regclass) then
    alter table public.community_events add constraint cc_event_capacity_check check (capacity is null or capacity between 1 and 5000);
  end if;
end $$;
create table if not exists public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.community_events(id) on delete cascade,
  application_id uuid not null references public.membership_applications(id) on delete cascade,
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  event_title text not null,
  event_starts_at timestamptz not null,
  event_ends_at timestamptz not null,
  event_venue text not null,
  attendee_name text not null,
  attendee_email text not null,
  status text not null default 'registered' check (status in ('registered','attended','cancelled')),
  registered_at timestamptz not null default now(),
  checked_in_at timestamptz,
  cancelled_at timestamptz,
  unique (event_id, application_id, auth_user_id)
);
alter table public.event_registrations enable row level security;
revoke all on public.event_registrations from public, anon, authenticated;
grant select, insert, update on public.event_registrations to service_role;
create index if not exists cc_event_registration_active on public.event_registrations(event_id) where status in ('registered','attended');
create index if not exists cc_event_registration_member on public.event_registrations(application_id,auth_user_id,event_id);

-- Every booking, cancellation and capacity update acquires the same event row lock.
-- This serializes concurrent requests and prevents overselling the final seat.
create or replace function public.cc_book_event(p_event_id uuid,p_application_id uuid,p_auth_user_id uuid)
returns text language plpgsql security invoker set search_path = '' as $$
declare e public.community_events%rowtype; a public.membership_applications%rowtype; r public.event_registrations%rowtype;
begin
  select * into e from public.community_events where id=p_event_id for update;
  if not found then return 'unavailable'; end if;
  select * into a from public.membership_applications where id=p_application_id and auth_user_id=p_auth_user_id and status='approved' for share;
  if not found then return 'unauthorized'; end if;
  select * into r from public.event_registrations where event_id=p_event_id and application_id=p_application_id and auth_user_id=p_auth_user_id;
  if found and r.status in ('registered','attended') then return 'already'; end if;
  if e.status<>'published' or not e.registration_enabled or e.starts_at<=clock_timestamp() then return 'closed'; end if;
  if e.capacity is not null and (select count(*) from public.event_registrations where event_id=e.id and status in ('registered','attended')) >= e.capacity then return 'full'; end if;
  insert into public.event_registrations(event_id,application_id,auth_user_id,event_title,event_starts_at,event_ends_at,event_venue,attendee_name,attendee_email,status)
  values(e.id,a.id,a.auth_user_id,e.title,e.starts_at,e.ends_at,e.venue,a.full_name,a.email,'registered')
  on conflict(event_id,application_id,auth_user_id) do update set
    event_title=excluded.event_title,event_starts_at=excluded.event_starts_at,event_ends_at=excluded.event_ends_at,event_venue=excluded.event_venue,
    attendee_name=excluded.attendee_name,attendee_email=excluded.attendee_email,
    status='registered',registered_at=clock_timestamp(),checked_in_at=null,cancelled_at=null;
  return 'booked';
end $$;

create or replace function public.cc_cancel_event(p_event_id uuid,p_application_id uuid,p_auth_user_id uuid)
returns text language plpgsql security invoker set search_path = '' as $$
declare e public.community_events%rowtype; n integer;
begin
  select * into e from public.community_events where id=p_event_id for update;
  if not found or e.starts_at<=clock_timestamp() then return 'closed'; end if;
  if not exists(select 1 from public.membership_applications where id=p_application_id and auth_user_id=p_auth_user_id and status='approved') then return 'unauthorized'; end if;
  update public.event_registrations set status='cancelled',cancelled_at=clock_timestamp(),checked_in_at=null
    where event_id=e.id and application_id=p_application_id and auth_user_id=p_auth_user_id and status='registered';
  get diagnostics n=row_count;
  return case when n=1 then 'cancelled' else 'unavailable' end;
end $$;

create or replace function public.cc_event_settings(p_event_id uuid,p_enabled boolean,p_capacity integer)
returns text language plpgsql security invoker set search_path = '' as $$
declare n bigint;
begin
  perform 1 from public.community_events where id=p_event_id for update;
  if not found then return 'unavailable'; end if;
  if p_enabled is null or (p_capacity is not null and (p_capacity<1 or p_capacity>5000)) then return 'invalid'; end if;
  select count(*) into n from public.event_registrations where event_id=p_event_id and status in ('registered','attended');
  if p_capacity is not null and p_capacity<n then return 'capacity'; end if;
  update public.community_events set registration_enabled=p_enabled,capacity=p_capacity,updated_at=clock_timestamp() where id=p_event_id;
  return 'saved';
end $$;

create or replace function public.cc_attendee_status(p_event_id uuid,p_registration_id uuid,p_action text)
returns text language plpgsql security invoker set search_path = '' as $$
declare n integer;
begin
  perform 1 from public.community_events where id=p_event_id for update;
  if not found then return 'unavailable'; end if;
  if p_action='checkin' then
    update public.event_registrations set status='attended',checked_in_at=clock_timestamp()
     where id=p_registration_id and event_id=p_event_id and status='registered';
  elsif p_action='undo' then
    update public.event_registrations set status='registered',checked_in_at=null
     where id=p_registration_id and event_id=p_event_id and status='attended';
  elsif p_action='cancel' then
    update public.event_registrations set status='cancelled',cancelled_at=clock_timestamp(),checked_in_at=null
     where id=p_registration_id and event_id=p_event_id and status='registered';
  else return 'invalid'; end if;
  get diagnostics n=row_count;
  return case when n=1 then 'updated' else 'unavailable' end;
end $$;

-- Only published events are returned, except a member's own reservations for
-- unpublished events (restricted to title and schedule; no draft description).
create or replace function public.cc_member_event_feed(p_application_id uuid,p_auth_user_id uuid,p_mine boolean,p_event_id uuid,p_offset integer)
returns table(id uuid,title text,starts_at timestamptz,ends_at timestamptz,venue text,
  registration_enabled boolean,capacity integer,seats_taken bigint,my_status text,published boolean)
language sql stable security invoker set search_path = '' as $$
  select e.id,case when e.status='published' then e.title else r.event_title end,
    case when e.status='published' then e.starts_at else r.event_starts_at end,
    case when e.status='published' then e.ends_at else r.event_ends_at end,
    case when e.status='published' then e.venue else '' end,
    e.registration_enabled and e.status='published',case when e.status='published' then e.capacity else null end,
    case when e.status='published' then (select count(*) from public.event_registrations x where x.event_id=e.id and x.status in ('registered','attended')) else 0::bigint end,
    r.status,e.status='published'
  from public.community_events e
  left join public.event_registrations r on r.event_id=e.id and r.application_id=p_application_id and r.auth_user_id=p_auth_user_id
  where exists(select 1 from public.membership_applications a where a.id=p_application_id and a.auth_user_id=p_auth_user_id and a.status='approved')
    and (p_event_id is null or e.id=p_event_id)
    and ((p_mine and r.id is not null) or (not p_mine and ((e.status='published' and e.registration_enabled and e.ends_at>=now()) or (p_event_id is not null and r.id is not null))))
  order by e.starts_at,e.id limit 13 offset greatest(0,least(coalesce(p_offset,0),12000));
$$;
revoke all on function public.cc_book_event(uuid,uuid,uuid) from public,anon,authenticated;
revoke all on function public.cc_cancel_event(uuid,uuid,uuid) from public,anon,authenticated;
revoke all on function public.cc_event_settings(uuid,boolean,integer) from public,anon,authenticated;
revoke all on function public.cc_attendee_status(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.cc_member_event_feed(uuid,uuid,boolean,uuid,integer) from public,anon,authenticated;
grant execute on function public.cc_book_event(uuid,uuid,uuid),public.cc_cancel_event(uuid,uuid,uuid),public.cc_event_settings(uuid,boolean,integer),public.cc_attendee_status(uuid,uuid,text),public.cc_member_event_feed(uuid,uuid,boolean,uuid,integer) to service_role;
commit;
