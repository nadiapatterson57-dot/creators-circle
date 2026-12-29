begin;
create table if not exists public.academy_courses (
  id uuid primary key default gen_random_uuid(),
  title text not null check(char_length(btrim(title)) between 3 and 120),
  summary text not null check(char_length(btrim(summary)) between 10 and 2000),
  category text not null check(category in ('Design','Photography','Media','Content Creation','Technology','Music and Arts','Creative Business','Other')),
  level text not null check(level in ('Beginner','Intermediate','Advanced','All levels')),
  instructor text not null default '' check(char_length(instructor)<=120),
  access_tier text not null default 'free' check(access_tier in ('free','premium')),
  status text not null default 'draft' check(status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.academy_lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.academy_courses(id) on delete cascade,
  title text not null check(char_length(btrim(title)) between 3 and 120),
  "position" integer not null check("position" between 1 and 10000),
  body text not null check(char_length(btrim(body)) between 10 and 10000),
  resource_type text not null default 'Text only' check(resource_type in ('Text only','Article','Video','PDF','External link')),
  resource_url text not null default '' check(char_length(resource_url)<=500),
  status text not null default 'draft' check(status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(course_id,id)
);
create table if not exists public.academy_enrollments (
  course_id uuid not null references public.academy_courses(id) on delete cascade,
  application_id uuid not null references public.membership_applications(id) on delete cascade,
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  enrolled_at timestamptz not null default now(),
  primary key(course_id,application_id,auth_user_id)
);
create table if not exists public.academy_progress (
  course_id uuid not null,
  lesson_id uuid not null,
  application_id uuid not null,
  auth_user_id uuid not null,
  completed_at timestamptz not null default now(),
  primary key(lesson_id,application_id,auth_user_id),
  foreign key(course_id,lesson_id) references public.academy_lessons(course_id,id) on delete cascade,
  foreign key(course_id,application_id,auth_user_id) references public.academy_enrollments(course_id,application_id,auth_user_id) on delete cascade
);
alter table public.academy_courses enable row level security;
alter table public.academy_lessons enable row level security;
alter table public.academy_enrollments enable row level security;
alter table public.academy_progress enable row level security;
revoke all on public.academy_courses,public.academy_lessons,public.academy_enrollments,public.academy_progress from public,anon,authenticated;
grant select,insert,update on public.academy_courses,public.academy_lessons to service_role;
grant select,insert on public.academy_enrollments to service_role;
grant select,insert,delete on public.academy_progress to service_role;
create index if not exists cc_academy_lesson_order on public.academy_lessons(course_id,"position",id);
create index if not exists cc_academy_enrollment_member on public.academy_enrollments(application_id,auth_user_id,course_id);
create index if not exists cc_academy_progress_member on public.academy_progress(course_id,application_id,auth_user_id);

create or replace function public.cc_academy_enroll(p_course_id uuid,p_application_id uuid,p_auth_user_id uuid)
returns text language plpgsql security invoker set search_path='' as $$
declare c public.academy_courses%rowtype;
begin
  select * into c from public.academy_courses where id=p_course_id for share;
  if not found or c.status<>'published' or c.access_tier<>'free' then return 'unavailable'; end if;
  if not exists(select 1 from public.membership_applications a where a.id=p_application_id and a.auth_user_id=p_auth_user_id and a.status='approved') then return 'unauthorized'; end if;
  if not exists(select 1 from public.academy_lessons l where l.course_id=c.id and l.status='published') then return 'unavailable'; end if;
  insert into public.academy_enrollments(course_id,application_id,auth_user_id)
  values(c.id,p_application_id,p_auth_user_id) on conflict do nothing;
  return 'enrolled';
end;
$$;

create or replace function public.cc_academy_complete(p_course_id uuid,p_lesson_id uuid,p_application_id uuid,p_auth_user_id uuid,p_completed boolean)
returns text language plpgsql security invoker set search_path='' as $$
begin
  perform 1 from public.academy_courses c where c.id=p_course_id and c.status='published' and c.access_tier='free' for share;
  if not found then return 'unavailable'; end if;
  perform 1 from public.academy_lessons l where l.id=p_lesson_id and l.course_id=p_course_id and l.status='published' for share;
  if not found then return 'unavailable'; end if;
  if not exists(select 1 from public.membership_applications a where a.id=p_application_id and a.auth_user_id=p_auth_user_id and a.status='approved')
     or not exists(select 1 from public.academy_enrollments e where e.course_id=p_course_id and e.application_id=p_application_id and e.auth_user_id=p_auth_user_id) then return 'unauthorized'; end if;
  if p_completed is true then
    insert into public.academy_progress(course_id,lesson_id,application_id,auth_user_id)
      values(p_course_id,p_lesson_id,p_application_id,p_auth_user_id) on conflict do nothing;
  elsif p_completed is false then
    delete from public.academy_progress where course_id=p_course_id and lesson_id=p_lesson_id and application_id=p_application_id and auth_user_id=p_auth_user_id;
  else return 'unavailable'; end if;
  return 'progress';
end;
$$;

create or replace function public.cc_academy_catalogue(p_application_id uuid,p_auth_user_id uuid,p_mine boolean,p_category text,p_course_id uuid,p_offset integer)
returns table(id uuid,title text,summary text,category text,level text,instructor text,access_tier text,enrolled boolean,lesson_count bigint,completed_count bigint)
language sql stable security invoker set search_path='' as $$
  select c.id,c.title,c.summary,c.category,c.level,c.instructor,c.access_tier,e.course_id is not null,
    (select count(*) from public.academy_lessons l where l.course_id=c.id and l.status='published'),
    (select count(*) from public.academy_progress p join public.academy_lessons l on l.id=p.lesson_id and l.course_id=p.course_id where p.course_id=c.id and p.application_id=p_application_id and p.auth_user_id=p_auth_user_id and l.status='published')
  from public.academy_courses c left join public.academy_enrollments e on e.course_id=c.id and e.application_id=p_application_id and e.auth_user_id=p_auth_user_id
  where c.status='published'
    and exists(select 1 from public.membership_applications a where a.id=p_application_id and a.auth_user_id=p_auth_user_id and a.status='approved')
    and (not coalesce(p_mine,false) or e.course_id is not null)
    and (coalesce(p_category,'')='' or c.category=p_category)
    and (p_course_id is null or c.id=p_course_id)
  order by c.updated_at desc,c.id limit 13 offset greatest(0,least(coalesce(p_offset,0),12000));
$$;

create or replace function public.cc_academy_materials(p_course_id uuid,p_application_id uuid,p_auth_user_id uuid,p_offset integer)
returns table(id uuid,title text,"position" integer,body text,resource_type text,resource_url text,completed boolean)
language sql stable security invoker set search_path='' as $$
  select l.id,l.title,l."position",l.body,l.resource_type,l.resource_url,p.lesson_id is not null
  from public.academy_lessons l join public.academy_courses c on c.id=l.course_id
  join public.academy_enrollments e on e.course_id=c.id and e.application_id=p_application_id and e.auth_user_id=p_auth_user_id
  left join public.academy_progress p on p.course_id=c.id and p.lesson_id=l.id and p.application_id=p_application_id and p.auth_user_id=p_auth_user_id
  where c.id=p_course_id and c.status='published' and c.access_tier='free' and l.status='published'
    and exists(select 1 from public.membership_applications a where a.id=p_application_id and a.auth_user_id=p_auth_user_id and a.status='approved')
  order by l."position",l.id limit 13 offset greatest(0,least(coalesce(p_offset,0),12000));
$$;
revoke all on function public.cc_academy_enroll(uuid,uuid,uuid),public.cc_academy_complete(uuid,uuid,uuid,uuid,boolean),public.cc_academy_catalogue(uuid,uuid,boolean,text,uuid,integer),public.cc_academy_materials(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.cc_academy_enroll(uuid,uuid,uuid),public.cc_academy_complete(uuid,uuid,uuid,uuid,boolean),public.cc_academy_catalogue(uuid,uuid,boolean,text,uuid,integer),public.cc_academy_materials(uuid,uuid,uuid,integer) to service_role;
commit;
-- Run the entire file, including this verification query.
select to_regclass('public.academy_courses') as courses,
  to_regclass('public.academy_lessons') as lessons,
  to_regclass('public.academy_enrollments') as enrollments,
  to_regclass('public.academy_progress') as progress;