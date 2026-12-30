-- Creators Circle: reversible portal deactivation and confirmed permanent deletion.
-- Apply to the existing database. Existing records are not modified or deleted.
begin;
alter table public.membership_applications
  add column if not exists deactivated_at timestamptz,
  add column if not exists deletion_started_at timestamptz,
  add column if not exists deletion_user_id uuid;

-- Keep the original status vocabulary for all existing authorization RPCs.
-- A deactivated member is never approved, even if an older admin form is submitted.
do $$ begin
  if not exists (select 1 from pg_constraint where conrelid='public.membership_applications'::regclass and conname='cc_deactivated_member_guard') then
    alter table public.membership_applications add constraint cc_deactivated_member_guard
      check (deactivated_at is null or status='declined');
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.membership_applications'::regclass and conname='cc_deletion_guard') then
    alter table public.membership_applications add constraint cc_deletion_guard
      check ((deletion_started_at is null and deletion_user_id is null) or
             (deletion_started_at is not null and deactivated_at is not null and
              (auth_user_id is null or (deletion_user_id is not null and auth_user_id=deletion_user_id))));
  end if;
end $$;
create index if not exists cc_members_deactivated_idx on public.membership_applications(deactivated_at) where deactivated_at is not null;

create table if not exists public.cc_member_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null,
  application_id uuid not null,
  action text not null check(action in ('deactivate','reactivate','delete_started','delete_completed')),
  created_at timestamptz not null default now()
);
alter table public.cc_member_audit enable row level security;
revoke all on public.cc_member_audit from public, anon, authenticated;
grant select on public.cc_member_audit to service_role;

-- Only the verified server administrator calls these RPCs. SQL checks the admin
-- identity against Auth, protects their own account and uses a row lock for transitions.
create or replace function public.cc_manage_member_lifecycle(p_application_id uuid,p_admin_id uuid,p_choice text,p_confirmation text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.membership_applications%rowtype; admin_email text; target_email text; target_id uuid;
begin
  select u.email into admin_email from auth.users u where u.id=p_admin_id and u.deleted_at is null;
  if admin_email is null then return jsonb_build_object('code','protected'); end if;
  select * into a from public.membership_applications where id=p_application_id for update;
  if not found then return jsonb_build_object('code','missing'); end if;
  target_id:=coalesce(a.deletion_user_id,a.auth_user_id);
  if target_id=p_admin_id or lower(trim(a.email))=lower(trim(admin_email)) then
    return jsonb_build_object('code','protected');
  end if;
  if p_choice='deactivate' then
    if a.status<>'approved' or a.deactivated_at is not null then return jsonb_build_object('code','invalid_state'); end if;
    update public.membership_applications set status='declined',deactivated_at=now() where id=a.id;
    insert into public.cc_member_audit(actor_id,application_id,action) values(p_admin_id,a.id,'deactivate');
    return jsonb_build_object('code','deactivated');
  elsif p_choice='reactivate' then
    if a.deactivated_at is null or a.deletion_started_at is not null then return jsonb_build_object('code','invalid_state'); end if;
    update public.membership_applications set status='approved',deactivated_at=null where id=a.id;
    insert into public.cc_member_audit(actor_id,application_id,action) values(p_admin_id,a.id,'reactivate');
    return jsonb_build_object('code','reactivated');
  elsif p_choice='begin_delete' then
    if a.deactivated_at is null or a.status<>'declined' then return jsonb_build_object('code','invalid_state'); end if;
    if p_confirmation is null or lower(trim(p_confirmation))<>lower(trim(a.email)) then return jsonb_build_object('code','confirmation'); end if;
    -- Never delete an unlinked Auth account merely because an email matches.
    if target_id is not null then
      select u.email into target_email from auth.users u where u.id=target_id;
      if found and (target_email is null or lower(trim(target_email))<>lower(trim(a.email))) then return jsonb_build_object('code','identity_conflict'); end if;
      if exists(select 1 from public.membership_applications b where b.auth_user_id=target_id and b.id<>a.id) then return jsonb_build_object('code','identity_conflict'); end if;
    end if;
    if a.deletion_started_at is null then
      update public.membership_applications set deletion_started_at=now(),deletion_user_id=target_id where id=a.id;
      insert into public.cc_member_audit(actor_id,application_id,action) values(p_admin_id,a.id,'delete_started');
    end if;
    return jsonb_build_object('code','ready','uid',target_id,'auth_exists',exists(select 1 from auth.users u where u.id=target_id),'avatar_bucket',exists(select 1 from storage.buckets b where b.id='cc-member-avatars'));
  elsif p_choice='finish_delete' then
    if a.deactivated_at is null or a.deletion_started_at is null or a.status<>'declined' then return jsonb_build_object('code','invalid_state'); end if;
    if p_confirmation is null or lower(trim(p_confirmation))<>lower(trim(a.email)) then return jsonb_build_object('code','confirmation'); end if;
    if target_id is not null and exists(select 1 from auth.users u where u.id=target_id) then return jsonb_build_object('code','auth_present'); end if;
    -- Existing profile, event registration and academy foreign keys cascade.
    delete from public.membership_applications where id=a.id;
    insert into public.cc_member_audit(actor_id,application_id,action) values(p_admin_id,a.id,'delete_completed');
    return jsonb_build_object('code','deleted');
  end if;
  return jsonb_build_object('code','invalid_state');
end $$;
revoke all on function public.cc_manage_member_lifecycle(uuid,uuid,text,text) from public, anon, authenticated;
grant execute on function public.cc_manage_member_lifecycle(uuid,uuid,text,text) to service_role;

-- Refresh the API schema for the new fields/function.
notify pgrst,'reload schema';
commit;
