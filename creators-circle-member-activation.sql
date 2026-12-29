-- Creators Circle: Phase 5 — link reviewed applications to Supabase Auth accounts.
-- Run in the existing Creators Circle project's SQL Editor AFTER the membership table is created.
-- This migration preserves existing records. It does not create, approve or invite any users.

begin;

alter table public.membership_applications
  add column if not exists auth_user_id uuid references auth.users(id) on delete set null;

-- One Auth user may be linked to only one membership application.
create unique index if not exists membership_applications_auth_user_unique
  on public.membership_applications (auth_user_id)
  where auth_user_id is not null;

-- Keep the application's private fields inaccessible to client roles.
alter table public.membership_applications enable row level security;
revoke all on table public.membership_applications from public, anon, authenticated;
grant select, insert, update on table public.membership_applications to service_role;

commit;

select column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public' and table_name = 'membership_applications'
  and column_name = 'auth_user_id';
