-- Creators Circle: private membership applications (Phase 3A).
-- Run in the SQL Editor of a NEW Creators Circle Supabase project.
-- No public reading or direct public submission is permitted.
-- A server-side Next.js endpoint will be added in the next phase.

begin;

create table if not exists public.membership_applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  email text not null check (char_length(btrim(email)) between 3 and 254 and position('@' in email) > 1),
  phone text check (phone is null or char_length(phone) <= 40),
  location text not null check (char_length(btrim(location)) between 2 and 150),
  creative_discipline text not null check (creative_discipline in ('Design','Media','Content Creation','Technology','Music and Arts','Creative Business','Other')),
  experience_level text not null check (experience_level in ('Beginner','Intermediate','Experienced')),
  instagram_username text check (instagram_username is null or char_length(instagram_username) <= 100),
  portfolio_url text check (portfolio_url is null or char_length(portfolio_url) <= 500),
  reason_for_joining text check (reason_for_joining is null or char_length(reason_for_joining) <= 1500),
  consent_given boolean not null check (consent_given = true),
  consent_notice_version text not null default 'membership-v1',
  status text not null default 'pending' check (status in ('pending','approved','declined')),
  created_at timestamptz not null default now()
);

-- Reject duplicate applications for the same email ignoring case/outer spaces.
create unique index if not exists membership_applications_email_unique
  on public.membership_applications (lower(btrim(email)));

create index if not exists membership_applications_status_created_idx
  on public.membership_applications (status, created_at desc);

-- Lock the table down even if the project's default grants are permissive.
alter table public.membership_applications enable row level security;
revoke all on table public.membership_applications from public, anon, authenticated, service_role;

-- Only the trusted server role may submit or review applications.
-- No anonymous/authenticated access policies are created on purpose.
grant select, insert, update on table public.membership_applications to service_role;

commit;

-- Setup verification: expect one row with rls_enabled = true.
select n.nspname as schema_name, c.relname as table_name, c.relrowsecurity as rls_enabled
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'membership_applications';
