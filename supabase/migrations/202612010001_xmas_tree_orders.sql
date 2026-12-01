-- Family-name Christmas tree orders from /creative/family_name_xmas_tree.
-- Prices mirror lib/xmas-tree.ts; place_xmas_tree_order recomputes the total and rejects a mismatch.
-- Apply after 202610240001_shop_roles.sql (uses public.member_role and private.shop_audit).
begin;

create table public.xmas_tree_orders (
  id uuid primary key,
  user_id uuid references auth.users(id) on delete set null,
  design jsonb not null,
  size text not null check (size in ('S','M','L')),
  material text not null check (material in ('pla','wood','acrylic')),
  quantity integer not null check (quantity between 1 and 20),
  delivery text not null check (delivery in ('ub','pickup')),
  district text not null default '', address text not null default '',
  last_name text not null, first_name text not null, phone text not null, email text not null,
  note text not null default '' check (char_length(note) <= 500),
  delivery_fee numeric(14,2) not null default 0,
  total numeric(14,2) not null check (total > 0),
  delivery_date date not null,
  status text not null default 'pending_payment'
    check (status in ('pending_payment','paid','in_production','shipped','delivered','cancelled')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index xmas_tree_orders_date on public.xmas_tree_orders(created_at desc);
create index xmas_tree_orders_phone_date on public.xmas_tree_orders(phone, created_at desc);
create index xmas_tree_orders_user_date on public.xmas_tree_orders(user_id, created_at desc);

alter table public.xmas_tree_orders enable row level security;
revoke all on public.xmas_tree_orders from anon, authenticated;
grant select on public.xmas_tree_orders to authenticated;
grant all on public.xmas_tree_orders to service_role;
create policy "Own tree orders or staff" on public.xmas_tree_orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.member_role()) in ('admin','superadmin'));

-- Called only by the xmas-tree-order edge function (service role) after Turnstile passes.
create function public.place_xmas_tree_order(member_id uuid, request_id uuid, design jsonb, size text, material text,
  quantity integer, delivery text, district text, address text, last_name text, first_name text, phone text,
  email text, note text, expected_total numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare existing public.xmas_tree_orders; names jsonb := design->'names';
  clean_phone text := regexp_replace(btrim(coalesce(phone,'')),'[ ()-]','','g');
  clean_email text := lower(btrim(coalesce(email,'')));
  unit numeric; fee numeric; amount numeric;
  ready date := (now() at time zone 'Asia/Ulaanbaatar')::date + 3;
begin
  if request_id is null or design is null or jsonb_typeof(names) is distinct from 'array'
    or jsonb_array_length(names) not between 1 and 12
    or exists (select 1 from jsonb_array_elements(names) n where jsonb_typeof(n) <> 'string' or char_length(btrim(n #>> '{}')) not between 1 and 20)
    or char_length(coalesce(design->>'bottomText','')) > 24
    or coalesce(design->>'font','') !~ '^[a-z]{2,20}$'
    or pg_column_size(design) > 4000 then raise exception 'invalid_design'; end if;
  if char_length(btrim(coalesce(last_name,''))) not between 1 and 60
    or char_length(btrim(coalesce(first_name,''))) not between 1 and 60
    or clean_phone !~ '^\+?[0-9]{6,15}$'
    or char_length(clean_email) > 254 or clean_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    or quantity is null or quantity not between 1 and 20
    or char_length(coalesce(note,'')) > 500
    or (delivery = 'ub' and (char_length(btrim(coalesce(district,''))) not between 2 and 40
      or char_length(btrim(coalesce(address,''))) not between 5 and 300))
    then raise exception 'invalid_order'; end if;
  unit := case size when 'S' then 45000 when 'M' then 65000 when 'L' then 95000 end
    + case material when 'pla' then 0 when 'wood' then 10000 when 'acrylic' then 20000 end;
  fee := case delivery when 'ub' then 5000 when 'pickup' then 0 end;
  if unit is null or fee is null then raise exception 'invalid_order'; end if;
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
    last_name, first_name, phone, email, note, delivery_fee, total, delivery_date)
  values (request_id, member_id, design, size, material, quantity, delivery,
    case when delivery = 'ub' then btrim(district) else '' end, case when delivery = 'ub' then btrim(address) else '' end,
    btrim(last_name), btrim(first_name), clean_phone, clean_email, btrim(coalesce(note,'')), fee, amount, ready);
  return jsonb_build_object('id', request_id, 'total', amount, 'delivery_date', ready);
end; $$;
revoke all on function public.place_xmas_tree_order(uuid,uuid,jsonb,text,text,integer,text,text,text,text,text,text,text,text,numeric) from public, anon, authenticated;
grant execute on function public.place_xmas_tree_order(uuid,uuid,jsonb,text,text,integer,text,text,text,text,text,text,text,text,numeric) to service_role;

-- Staff move an order through payment, production and delivery.
create function public.admin_xmas_tree_order_status(order_id uuid, new_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare previous_status text;
begin
  if public.member_role() not in ('admin','superadmin') then raise exception 'forbidden'; end if;
  if new_status not in ('pending_payment','paid','in_production','shipped','delivered','cancelled') then raise exception 'invalid_status'; end if;
  select status into previous_status from public.xmas_tree_orders where id = order_id for update;
  if not found then raise exception 'order_not_found'; end if;
  update public.xmas_tree_orders set status = new_status, updated_at = now() where id = order_id;
  insert into private.shop_audit(actor, action, target, details)
    values (auth.uid(), 'xmas_tree_order_status', order_id::text, jsonb_build_object('from', previous_status, 'to', new_status));
end; $$;
revoke all on function public.admin_xmas_tree_order_status(uuid,text) from public, anon;
grant execute on function public.admin_xmas_tree_order_status(uuid,text) to authenticated;

commit;
