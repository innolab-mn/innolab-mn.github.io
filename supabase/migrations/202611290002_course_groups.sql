-- Courses are taken as whole classes ("анги"): fixed weekdays, a daily time, a start date
-- and a number of weeks. Replaces the per-slot schedule from 202611290001.
-- Registrations now go through the course-register Edge Function, which checks Turnstile.
begin;

do $$ begin
  if exists (select 1 from public.course_registrations) then raise exception 'registrations_exist: migrate them manually first'; end if;
end $$;

drop function if exists public.register_for_course(uuid,text,integer,text,text,text,text,uuid[],numeric);
drop function if exists public.course_slot_availability(text);
drop table if exists public.course_registration_slots;
drop table if exists public.course_registrations;
drop table if exists public.course_slots;

create table public.course_groups (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.course_offerings(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  weekdays smallint[] not null check (cardinality(weekdays) between 1 and 7 and weekdays <@ array[1,2,3,4,5,6,7]::smallint[]),
  start_time time not null,
  end_time time not null check (end_time > start_time),
  start_date date not null,
  weeks integer not null check (weeks between 1 and 52),
  price numeric(14,2) not null check (price >= 0),
  capacity integer not null default 12 check (capacity between 1 and 1000),
  sort integer not null default 0
);
create index course_groups_course on public.course_groups(course_id, sort, start_date);

create table public.course_registrations (
  id uuid primary key,
  course_id text not null references public.course_offerings(id) on delete restrict,
  group_id uuid not null references public.course_groups(id) on delete restrict,
  user_id uuid references auth.users(id) on delete set null,
  last_name text not null, first_name text not null, phone text not null, email text not null,
  people integer not null check (people between 1 and 50),
  total numeric(14,2) not null check (total >= 0),
  status text not null default 'pending_payment' check (status in ('pending_payment','paid','cancelled')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index course_registrations_course_date on public.course_registrations(course_id, created_at desc);
create index course_registrations_group on public.course_registrations(group_id);
create index course_registrations_phone_date on public.course_registrations(phone, created_at desc);

alter table public.course_groups enable row level security;
alter table public.course_registrations enable row level security;
revoke all on public.course_groups, public.course_registrations from anon, authenticated;
grant select on public.course_groups to anon, authenticated;
grant insert, update, delete on public.course_groups to authenticated;
create policy "Published course groups" on public.course_groups for select
  using (exists (select 1 from public.course_offerings c where c.id = course_id and c.published));
create policy "Staff manage course groups" on public.course_groups for all to authenticated
  using ((select public.member_role()) in ('admin','superadmin'))
  with check ((select public.member_role()) in ('admin','superadmin'));
grant select on public.course_registrations to authenticated;
create policy "Own registrations or staff" on public.course_registrations for select to authenticated
  using (user_id = (select auth.uid()) or (select public.member_role()) in ('admin','superadmin'));

create function public.course_group_availability(target_course text)
returns table(group_id uuid, booked integer, remaining integer)
language sql stable security definer set search_path = '' as $$
  select g.id, coalesce(sum(r.people), 0)::integer, (g.capacity - coalesce(sum(r.people), 0))::integer
  from public.course_groups g
  join public.course_offerings c on c.id = g.course_id and c.published
  left join public.course_registrations r on r.group_id = g.id and r.status <> 'cancelled'
  where g.course_id = target_course
  group by g.id, g.capacity;
$$;
revoke all on function public.course_group_availability(text) from public;
grant execute on function public.course_group_availability(text) to anon, authenticated;

-- Called only by the course-register Edge Function (service role) after Turnstile succeeds.
-- member_id is the verified Auth user, or null for guests.
create function public.register_for_course(member_id uuid, request_id uuid, target_course text, target_group uuid,
  people integer, last_name text, first_name text, phone text, email text, expected_total numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare course public.course_offerings; grp public.course_groups; existing public.course_registrations; taken integer;
  clean_phone text := regexp_replace(btrim(coalesce(phone,'')),'[ ()-]','','g');
  clean_email text := lower(btrim(coalesce(email,''))); amount numeric;
  today date := (now() at time zone 'Asia/Ulaanbaatar')::date;
begin
  if request_id is null or target_course is null or target_group is null or people is null
    or char_length(btrim(coalesce(last_name,''))) not between 1 and 60
    or char_length(btrim(coalesce(first_name,''))) not between 1 and 60
    or clean_phone !~ '^\+?[0-9]{6,15}$'
    or char_length(clean_email) > 254 or clean_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'invalid_registration'; end if;
  perform pg_advisory_xact_lock(291102);
  select * into existing from public.course_registrations r where r.id = request_id;
  if found then
    if existing.group_id <> target_group or existing.user_id is distinct from member_id or existing.phone <> clean_phone then raise exception 'request_conflict'; end if;
    return jsonb_build_object('id', existing.id, 'total', existing.total);
  end if;
  select * into course from public.course_offerings c where c.id = target_course and c.published;
  if not found then raise exception 'course_unavailable'; end if;
  select * into grp from public.course_groups g where g.id = target_group and g.course_id = target_course;
  if not found then raise exception 'group_unavailable'; end if;
  if grp.start_date < today then raise exception 'group_started'; end if;
  if people not between 1 and course.max_people then raise exception 'invalid_people'; end if;
  if (select count(*) from public.course_registrations r where r.phone = clean_phone and r.created_at > now() - interval '1 hour') >= 5
    or (select count(*) from public.course_registrations r where r.created_at > now() - interval '1 hour') >= 200 then raise exception 'rate_limited'; end if;
  select coalesce(sum(r.people), 0) into taken from public.course_registrations r where r.group_id = grp.id and r.status <> 'cancelled';
  if grp.capacity - taken < people then raise exception 'group_full'; end if;
  amount := grp.price * people;
  if expected_total is distinct from amount then raise exception 'price_changed'; end if;
  insert into public.course_registrations(id, course_id, group_id, user_id, last_name, first_name, phone, email, people, total)
    values (request_id, target_course, grp.id, member_id, btrim(last_name), btrim(first_name), clean_phone, clean_email, people, amount);
  return jsonb_build_object('id', request_id, 'total', amount);
end; $$;
revoke all on function public.register_for_course(uuid,uuid,text,uuid,integer,text,text,text,text,numeric) from public, anon, authenticated;
grant execute on function public.register_for_course(uuid,uuid,text,uuid,integer,text,text,text,text,numeric) to service_role;

update public.course_offerings set description = 'Arduino ашиглан энгийн робот угсарч, програмчилж сурна. Өөрт тохирох ангиа сонгоод бүртгүүлээрэй. Үнэ нь нэг хүний бүтэн ангийн төлбөр.', updated_at = now() where id = 'demo';
-- Two classes for the demo course. Prices are placeholders; edit them in /admin.
insert into public.course_groups(course_id, name, weekdays, start_time, end_time, start_date, weeks, price, capacity, sort) values
  ('demo', 'Амралтын өдрийн анги', '{6,7}', '10:00', '12:00', '2026-12-05', 6, 240000, 12, 1),
  ('demo', 'Ажлын өдрийн оройн анги', '{1,3,5}', '17:00', '19:00', '2026-12-07', 4, 240000, 12, 2);

commit;
