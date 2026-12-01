-- Family-name Christmas tree: delivery is 15,000 ₮ inside Ulaanbaatar; countryside orders ('rural') are put on a bus
-- to the customer's aimag at no InnoLab charge. Mirrors lib/xmas-tree.ts deliveryOptions. Apply after 202612010003.
begin;

alter table public.xmas_tree_orders drop constraint xmas_tree_orders_delivery_check;
alter table public.xmas_tree_orders add constraint xmas_tree_orders_delivery_check check (delivery in ('ub','rural','pickup'));

create or replace function public.place_xmas_tree_order(member_id uuid, request_id uuid, design jsonb, size text, material text,
  quantity integer, delivery text, district text, address text, last_name text, first_name text, phone text,
  email text, note text, volume integer, expected_total numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare existing public.xmas_tree_orders; names jsonb := design->'names'; turns jsonb := design->'turns';
  clean_phone text := regexp_replace(btrim(coalesce(phone,'')),'[ ()-]','','g');
  clean_email text := lower(btrim(coalesce(email,'')));
  base numeric; turned boolean; unit numeric; fee numeric; amount numeric;
  ready date := (now() at time zone 'Asia/Ulaanbaatar')::date + 3;
begin
  if request_id is null or design is null or jsonb_typeof(names) is distinct from 'array'
    or jsonb_array_length(names) not between 1 and 12
    or exists (select 1 from jsonb_array_elements(names) n where jsonb_typeof(n) <> 'string' or char_length(btrim(n #>> '{}')) not between 1 and 20)
    or jsonb_typeof(turns) is distinct from 'array' or jsonb_array_length(turns) <> jsonb_array_length(names)
    or exists (select 1 from jsonb_array_elements(turns) t where jsonb_typeof(t) <> 'number' or (t #>> '{}')::numeric not between -20 and 20)
    or coalesce(design->>'stand','') not in ('none','plate','step','round','gift','log')
    or char_length(coalesce(design->>'bottomText','')) > 24
    or coalesce(design->>'font','') !~ '^[a-z0-9]{2,20}$'
    or pg_column_size(design) > 4000 then raise exception 'invalid_design'; end if;
  if char_length(btrim(coalesce(last_name,''))) not between 1 and 60
    or char_length(btrim(coalesce(first_name,''))) not between 1 and 60
    or clean_phone !~ '^\+?[0-9]{6,15}$'
    or char_length(clean_email) > 254 or clean_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    or quantity is null or quantity not between 1 and 20
    or char_length(coalesce(note,'')) > 500
    or (delivery in ('ub','rural') and (char_length(btrim(coalesce(district,''))) not between 2 and 40
      or char_length(btrim(coalesce(address,''))) not between 5 and 300))
    then raise exception 'invalid_order'; end if;

  -- Price by height (cm); PLA is the only material.
  select s.price into base from (values ('10', 25000), ('15', 35000), ('20', 45000), ('25', 55000), ('30', 65000), ('40', 85000)) as s(id, price) where s.id = size;
  -- Only city delivery is charged; countryside orders go by bus and the receiver pays the fare.
  fee := case delivery when 'ub' then 15000 when 'rural' then 0 when 'pickup' then 0 end;
  if base is null or fee is null or material is distinct from 'pla' then raise exception 'invalid_order'; end if;
  -- The measured volume is kept for the workshop; it no longer sets the price.
  if volume is not null and volume not between 1 and 20000 then raise exception 'invalid_volume'; end if;
  turned := exists (select 1 from jsonb_array_elements(turns) t where (t #>> '{}')::numeric <> 0);
  unit := base + case when turned then 8000 else 0 end;
  amount := unit * quantity + fee;

  perform pg_advisory_xact_lock(291201);
  select * into existing from public.xmas_tree_orders o where o.id = request_id;
  if found then
    if existing.phone <> clean_phone or existing.user_id is distinct from member_id then raise exception 'request_conflict'; end if;
    return jsonb_build_object('id', existing.id, 'total', existing.total, 'delivery_date', existing.delivery_date);
  end if;
  if expected_total is distinct from amount then raise exception 'price_changed'; end if;
  if (select count(*) from public.xmas_tree_orders o where o.phone = clean_phone and o.created_at > now() - interval '1 hour') >= 5
    or (select count(*) from public.xmas_tree_orders o where o.created_at > now() - interval '1 hour') >= 200 then raise exception 'rate_limited'; end if;

  insert into public.xmas_tree_orders(id, user_id, design, size, material, quantity, delivery, district, address,
    last_name, first_name, phone, email, note, delivery_fee, total, delivery_date, volume_cm3)
  values (request_id, member_id, design, size, material, quantity, delivery,
    case when delivery <> 'pickup' then btrim(district) else '' end, case when delivery <> 'pickup' then btrim(address) else '' end,
    btrim(last_name), btrim(first_name), clean_phone, clean_email, btrim(coalesce(note,'')), fee, amount, ready, volume);
  return jsonb_build_object('id', request_id, 'total', amount, 'delivery_date', ready);
end; $$;
revoke all on function public.place_xmas_tree_order(uuid,uuid,jsonb,text,text,integer,text,text,text,text,text,text,text,text,integer,numeric) from public, anon, authenticated;
grant execute on function public.place_xmas_tree_order(uuid,uuid,jsonb,text,text,integer,text,text,text,text,text,text,text,text,integer,numeric) to service_role;

commit;
