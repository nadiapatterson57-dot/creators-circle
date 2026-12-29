begin;
create table if not exists public.community_events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  category text not null check (category in ('Workshop','Meetup','Conference','Webinar','Other')),
  event_format text not null check (event_format in ('In person','Online','Hybrid')),
  venue text not null check (char_length(btrim(venue)) between 2 and 200),
  description text not null check (char_length(btrim(description)) between 10 and 3000),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  registration_url text not null default '' check (char_length(registration_url) <= 500),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.community_events enable row level security;
revoke all on public.community_events from public, anon, authenticated;
grant select, insert, update on public.community_events to service_role;
create index if not exists cc_community_events_public_idx
  on public.community_events (ends_at, starts_at, id) where status = 'published';
create index if not exists cc_community_events_admin_idx
  on public.community_events (updated_at desc, id);
commit;
