-- Install after the member lifecycle migration. Installation removes no records.
begin;
create or replace function public.cc_remove_membership_only(
  p_id uuid, p_actor uuid, p_mode text, p_email text
) returns text language plpgsql security definer set search_path='' as $$
declare
  a public.membership_applications%rowtype;
  actor_email text;
  photo boolean := false;
begin
  select lower(btrim(email)) into actor_email from auth.users
    where id=p_actor and deleted_at is null;
  if coalesce(actor_email,'')='' then return 'blocked'; end if;
  select * into a from public.membership_applications where id=p_id for update;
  if not found or a.deactivated_at is not null or a.deletion_started_at is not null
     or a.deletion_user_id is not null or coalesce(btrim(p_email),'')=''
     or lower(btrim(a.email)) is distinct from lower(btrim(p_email))
  then return 'blocked'; end if;

  if p_mode='declined' and a.status='declined' and a.auth_user_id is null
     and lower(btrim(a.email))<>actor_email then
    null;
  elsif p_mode='self' and a.status='approved' and a.auth_user_id=p_actor
     and lower(btrim(a.email))=actor_email then
    select exists(select 1 from storage.objects where bucket_id='cc-member-avatars'
      and name=p_actor::text||'/'||p_id::text||'/avatar.webp') into photo;
  else
    return 'blocked';
  end if;

  delete from public.membership_applications where id=p_id;
  if not found then return 'blocked'; end if;
  insert into public.cc_member_audit(actor_id,application_id,action)
    values(p_actor,p_id,'delete_completed');
  return case when photo then 'removed_photo_pending' else 'removed' end;
end;
$$;
revoke all on function public.cc_remove_membership_only(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.cc_remove_membership_only(uuid,uuid,text,text) to service_role;
commit;
