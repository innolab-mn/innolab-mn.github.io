-- Seats are taken only by paid registrations. Anyone can register while the class still has
-- unpaid seats; staff fill the class by confirming payments, which must fit the capacity.
begin;

create or replace function public.course_group_availability(target_course text)
returns table(group_id uuid, booked integer, remaining integer)
language sql stable security definer set search_path = '' as $$
  select g.id, coalesce(sum(r.people), 0)::integer, (g.capacity - coalesce(sum(r.people), 0))::integer
  from public.course_groups g
  join public.course_offerings c on c.id = g.course_id and c.published
  left join public.course_registrations r on r.group_id = g.id and r.status = 'paid'
  where g.course_id = target_course
  group by g.id, g.capacity;
$$;

create or replace function public.register_for_course(member_id uuid, request_id uuid, target_course text, target_group uuid,
  people integer, last_name text, first_name text, phone text, email text, expected_total numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare course public.course_offerings; grp public.course_groups; existing public.course_registrations; paid integer;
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
  -- Only paid registrations hold seats; a class already filled by payments takes no more sign-ups.
  select coalesce(sum(r.people), 0) into paid from public.course_registrations r where r.group_id = grp.id and r.status = 'paid';
  if grp.capacity - paid <= 0 then raise exception 'group_full'; end if;
  amount := grp.price * people;
  if expected_total is distinct from amount then raise exception 'price_changed'; end if;
  insert into public.course_registrations(id, course_id, group_id, user_id, last_name, first_name, phone, email, people, total)
    values (request_id, target_course, grp.id, member_id, btrim(last_name), btrim(first_name), clean_phone, clean_email, people, amount);
  return jsonb_build_object('id', request_id, 'total', amount);
end; $$;

create or replace function public.admin_course_registration_status(registration_id uuid, new_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare reg public.course_registrations; capacity integer; paid integer;
begin
  if public.member_role() not in ('admin','superadmin') then raise exception 'forbidden'; end if;
  perform pg_advisory_xact_lock(291102);
  select * into reg from public.course_registrations where id = registration_id for update;
  if not found then raise exception 'registration_not_found'; end if;
  if not ((reg.status = 'pending_payment' and new_status in ('paid','cancelled')) or
    (reg.status = 'paid' and new_status = 'cancelled')) then raise exception 'invalid_transition'; end if;
  if new_status = 'paid' then
    select g.capacity into capacity from public.course_groups g where g.id = reg.group_id;
    select coalesce(sum(r.people), 0) into paid from public.course_registrations r where r.group_id = reg.group_id and r.status = 'paid';
    if paid + reg.people > capacity then raise exception 'group_full'; end if;
  end if;
  update public.course_registrations set status = new_status, updated_at = now() where id = registration_id;
  insert into private.shop_audit(actor, action, target, details)
    values (auth.uid(), 'course_registration_status', registration_id::text, jsonb_build_object('from', reg.status, 'to', new_status));
end; $$;

commit;
