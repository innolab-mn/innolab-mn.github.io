-- Course registration: admin-managed course schedules and public sign-up forms.
-- Apply after 202610240001_shop_roles.sql (uses public.member_role and private.shop_audit).
begin;

create table public.course_offerings (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  title text not null check (char_length(btrim(title)) between 2 and 160),
  description text not null default '' check (char_length(description) <= 4000),
  location text not null default '' check (char_length(location) <= 300),
  max_people integer not null default 5 check (max_people between 1 and 50),
  published boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.course_slots (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.course_offerings(id) on delete cascade,
  slot_date date not null,
  start_time time not null,
  minutes integer not null check (minutes between 10 and 720),
  price numeric(14,2) not null check (price >= 0),
  capacity integer not null default 10 check (capacity between 1 and 1000),
  unique (course_id, slot_date, start_time)
);
create index course_slots_course_date on public.course_slots(course_id, slot_date, start_time);

create table public.course_registrations (
  id uuid primary key,
  course_id text not null references public.course_offerings(id) on delete restrict,
  user_id uuid references auth.users(id) on delete set null,
  last_name text not null, first_name text not null, phone text not null, email text not null,
  people integer not null check (people between 1 and 50),
  total numeric(14,2) not null check (total >= 0),
  status text not null default 'pending_payment' check (status in ('pending_payment','paid','cancelled')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index course_registrations_course_date on public.course_registrations(course_id, created_at desc);
create index course_registrations_phone_date on public.course_registrations(phone, created_at desc);

create table public.course_registration_slots (
  registration_id uuid not null references public.course_registrations(id) on delete cascade,
  slot_id uuid not null references public.course_slots(id) on delete restrict,
  price numeric(14,2) not null,
  primary key (registration_id, slot_id)
);
create index course_registration_slots_slot on public.course_registration_slots(slot_id);

alter table public.course_offerings enable row level security;
alter table public.course_slots enable row level security;
alter table public.course_registrations enable row level security;
alter table public.course_registration_slots enable row level security;
revoke all on public.course_offerings, public.course_slots, public.course_registrations, public.course_registration_slots from anon, authenticated;

-- Everyone can read published courses and their schedule. Staff manage everything.
grant select on public.course_offerings, public.course_slots to anon, authenticated;
grant insert, update, delete on public.course_offerings, public.course_slots to authenticated;
-- member_role() is not executable by anon, so public policies only check published.
create policy "Published courses" on public.course_offerings for select using (published);
create policy "Staff manage courses" on public.course_offerings for all to authenticated
  using ((select public.member_role()) in ('admin','superadmin'))
  with check ((select public.member_role()) in ('admin','superadmin'));
create policy "Published course slots" on public.course_slots for select
  using (exists (select 1 from public.course_offerings c where c.id = course_id and c.published));
create policy "Staff manage course slots" on public.course_slots for all to authenticated
  using ((select public.member_role()) in ('admin','superadmin'))
  with check ((select public.member_role()) in ('admin','superadmin'));

-- Registrations: written only by register_for_course; members see their own, staff see all.
grant select on public.course_registrations, public.course_registration_slots to authenticated;
create policy "Own registrations or staff" on public.course_registrations for select to authenticated
  using (user_id = (select auth.uid()) or (select public.member_role()) in ('admin','superadmin'));
create policy "Own registration slots or staff" on public.course_registration_slots for select to authenticated
  using (exists (select 1 from public.course_registrations r where r.id = registration_id
    and (r.user_id = (select auth.uid()) or (select public.member_role()) in ('admin','superadmin'))));

-- Remaining seats per slot, without exposing who registered.
create function public.course_slot_availability(target_course text)
returns table(slot_id uuid, booked integer, remaining integer)
language sql stable security definer set search_path = '' as $$
  select s.id, coalesce(sum(r.people), 0)::integer, (s.capacity - coalesce(sum(r.people), 0))::integer
  from public.course_slots s
  join public.course_offerings c on c.id = s.course_id and c.published
  left join public.course_registration_slots rs on rs.slot_id = s.id
  left join public.course_registrations r on r.id = rs.registration_id and r.status <> 'cancelled'
  where s.course_id = target_course
  group by s.id, s.capacity;
$$;
revoke all on function public.course_slot_availability(text) from public;
grant execute on function public.course_slot_availability(text) to anon, authenticated;

create function public.register_for_course(request_id uuid, target_course text, people integer,
  last_name text, first_name text, phone text, email text, slot_ids uuid[], expected_total numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare course public.course_offerings; existing public.course_registrations; slot record;
  clean_phone text := regexp_replace(btrim(coalesce(phone,'')),'[ ()-]','','g');
  clean_email text := lower(btrim(coalesce(email,''))); amount numeric := 0; slot_count integer;
  today date := (now() at time zone 'Asia/Ulaanbaatar')::date;
begin
  if request_id is null or target_course is null or people is null or slot_ids is null
    or char_length(btrim(coalesce(last_name,''))) not between 1 and 60
    or char_length(btrim(coalesce(first_name,''))) not between 1 and 60
    or clean_phone !~ '^\+?[0-9]{6,15}$'
    or char_length(clean_email) > 254 or clean_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'invalid_registration'; end if;
  slot_count := coalesce(array_length(slot_ids, 1), 0);
  if slot_count not between 1 and 60 or (select count(distinct x) from unnest(slot_ids) x) <> slot_count then raise exception 'invalid_slots'; end if;
  perform pg_advisory_xact_lock(291101);
  select * into existing from public.course_registrations r where r.id = request_id;
  if found then
    if existing.course_id <> target_course or existing.user_id is distinct from auth.uid() or existing.phone <> clean_phone then raise exception 'request_conflict'; end if;
    return jsonb_build_object('id', existing.id, 'total', existing.total);
  end if;
  select * into course from public.course_offerings c where c.id = target_course and c.published;
  if not found then raise exception 'course_unavailable'; end if;
  if people not between 1 and course.max_people then raise exception 'invalid_people'; end if;
  if (select count(*) from public.course_registrations r where r.phone = clean_phone and r.created_at > now() - interval '1 hour') >= 5
    or (select count(*) from public.course_registrations r where r.created_at > now() - interval '1 hour') >= 200 then raise exception 'rate_limited'; end if;
  for slot in
    select s.id, s.slot_date, s.price, s.capacity - coalesce((select sum(r.people) from public.course_registration_slots rs
      join public.course_registrations r on r.id = rs.registration_id and r.status <> 'cancelled' where rs.slot_id = s.id), 0) as remaining
    from public.course_slots s where s.id = any(slot_ids) and s.course_id = target_course
  loop
    if slot.slot_date < today then raise exception 'slot_past'; end if;
    if slot.remaining < people then raise exception 'slot_full'; end if;
    amount := amount + slot.price * people;
    slot_count := slot_count - 1;
  end loop;
  if slot_count <> 0 then raise exception 'invalid_slots'; end if;
  if expected_total is distinct from amount then raise exception 'price_changed'; end if;
  insert into public.course_registrations(id, course_id, user_id, last_name, first_name, phone, email, people, total)
    values (request_id, target_course, auth.uid(), btrim(last_name), btrim(first_name), clean_phone, clean_email, people, amount);
  insert into public.course_registration_slots(registration_id, slot_id, price)
    select request_id, s.id, s.price from public.course_slots s where s.id = any(slot_ids);
  return jsonb_build_object('id', request_id, 'total', amount);
end; $$;
revoke all on function public.register_for_course(uuid,text,integer,text,text,text,text,uuid[],numeric) from public;
grant execute on function public.register_for_course(uuid,text,integer,text,text,text,text,uuid[],numeric) to anon, authenticated;

create function public.admin_course_registration_status(registration_id uuid, new_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare previous_status text;
begin
  if public.member_role() not in ('admin','superadmin') then raise exception 'forbidden'; end if;
  select status into previous_status from public.course_registrations where id = registration_id for update;
  if not found then raise exception 'registration_not_found'; end if;
  if not ((previous_status = 'pending_payment' and new_status in ('paid','cancelled')) or
    (previous_status = 'paid' and new_status = 'cancelled')) then raise exception 'invalid_transition'; end if;
  update public.course_registrations set status = new_status, updated_at = now() where id = registration_id;
  insert into private.shop_audit(actor, action, target, details)
    values (auth.uid(), 'course_registration_status', registration_id::text, jsonb_build_object('from', previous_status, 'to', new_status));
end; $$;
revoke all on function public.admin_course_registration_status(uuid,text) from public, anon;
grant execute on function public.admin_course_registration_status(uuid,text) to authenticated;

-- Demo course: /course_register/demo
insert into public.course_offerings(id, title, description, location, max_people, published) values
  ('demo', 'Робот бүтээх демо сургалт',
   'Arduino ашиглан энгийн робот угсарч, програмчилж сурна. Хүссэн өдөр, цагаа сонгоод бүртгүүлээрэй. Үнэ нь нэг хүний нэг цагийн хуваарьт ногдоно.',
   'InnoLab лаборатори, Улаанбаатар', 5, true)
on conflict (id) do nothing;
insert into public.course_slots(course_id, slot_date, start_time, minutes, price, capacity) values
  ('demo', '2026-12-05', '10:00', 60, 20000, 12), ('demo', '2026-12-05', '11:30', 90, 30000, 12), ('demo', '2026-12-05', '14:00', 120, 40000, 10),
  ('demo', '2026-12-06', '10:00', 60, 20000, 12), ('demo', '2026-12-06', '14:00', 120, 40000, 10),
  ('demo', '2026-12-12', '10:00', 60, 20000, 12), ('demo', '2026-12-12', '11:30', 90, 30000, 12),
  ('demo', '2026-12-13', '10:00', 60, 20000, 12), ('demo', '2026-12-13', '14:00', 120, 40000, 10)
on conflict (course_id, slot_date, start_time) do nothing;

commit;
