-- Megha Generators: Supabase / PostgreSQL schema (run once in Supabase SQL Editor)
-- Rules enforced by the database itself: unique MG No., one customer per mobile number,
-- no double dispatch, return => Available in Warehouse, no deletes, audited payments/extensions/visits.

create table public.profiles(
  id uuid primary key references auth.users(id),
  name text not null default '', role text not null default 'staff' check (role in ('owner','staff')),
  can_reports boolean not null default false, active boolean not null default true);

-- First person to sign up becomes the owner; everyone after is staff.
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare first_user boolean := not exists(select 1 from profiles);
begin insert into profiles(id,name,role,can_reports)
  values(new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)), case when first_user then 'owner' else 'staff' end, first_user);
  return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create function public.is_staff() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from profiles where id=auth.uid() and active) $$;
create function public.is_owner() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from profiles where id=auth.uid() and active and role='owner') $$;

create sequence public.rental_seq; create sequence public.amc_seq;

create table public.generators(
  mg_no text primary key check (mg_no ~ '^MG[0-9]+$'),
  kva numeric not null check (kva between 1 and 1500),
  brand text, model text, engine text,
  gen_type text not null default 'Silent' check (gen_type in ('Silent','Open Type')),
  location text not null default 'Warehouse',
  status text not null default 'Available in Warehouse' check (status in ('Available in Warehouse','Reserved','In Transit','With Customer','Under Maintenance')),
  remarks text, created_at timestamptz default now());

create table public.customers(
  id uuid primary key default gen_random_uuid(),
  name text not null, contact_person text, mobile text not null,
  mobile_key text generated always as (right(regexp_replace(mobile,'\D','','g'),10)) stored,
  alt_mobile text, email text, billing_address text, site_address text, gst text, remarks text,
  merged_into uuid references customers(id), created_at timestamptz default now(),
  check (length(mobile_key)=10));
create unique index customers_mobile_uq on customers(mobile_key) where merged_into is null;

create table public.rentals(
  id uuid primary key default gen_random_uuid(),
  rental_no text not null unique default ('MGR-'||lpad(nextval('rental_seq')::text,4,'0')),
  customer_id uuid not null references customers(id),
  start_date date not null, dispatch_date date not null,
  expected_return date not null, original_return date not null,
  site text not null, total_amount numeric not null default 0 check (total_amount>=0),
  transport_by text check (transport_by in ('Company','Customer')), vehicle_no text,
  channel_required boolean not null default false, channel_qty int, transport_remarks text,
  operator_req text, remarks text, created_by uuid default auth.uid(), created_at timestamptz default now(),
  check (expected_return>=dispatch_date));

create table public.rental_items(
  id uuid primary key default gen_random_uuid(),
  rental_id uuid not null references rentals(id), mg_no text not null references generators(mg_no),
  rental_type text not null default 'Running' check (rental_type in ('Running','Standby')),
  returned_on date);
create unique index one_open_rental_per_generator on rental_items(mg_no) where returned_on is null;

create table public.rental_extensions(
  id uuid primary key default gen_random_uuid(), rental_id uuid not null references rentals(id),
  old_date date, new_date date not null, reason text, created_at timestamptz default now());
create table public.payments(
  id uuid primary key default gen_random_uuid(), rental_id uuid not null references rentals(id),
  paid_on date not null default current_date, amount numeric not null check (amount>0),
  mode text not null check (mode in ('Cash','UPI','Bank Transfer','Cheque','Other')), created_at timestamptz default now());

create table public.amcs(
  id uuid primary key default gen_random_uuid(),
  amc_no text not null unique default ('AMC-'||lpad(nextval('amc_seq')::text,4,'0')),
  customer_id uuid not null references customers(id), site text, kva numeric, mg_no text, remarks text, created_at timestamptz default now());
create table public.amc_contracts(
  id uuid primary key default gen_random_uuid(), amc_id uuid not null references amcs(id), seq int not null,
  start_date date not null, expiry_date date not null, total_visits int not null check (total_visits>=0),
  unique (amc_id,seq), check (expiry_date>start_date));
create table public.amc_visits(
  id uuid primary key default gen_random_uuid(), contract_id uuid not null references amc_contracts(id),
  visit_date date not null, purpose text, work_done text, next_visit date, created_at timestamptz default now());

-- Dispatch: generator must be free; mark With Customer at the site.
create function public.trg_item_ins() returns trigger language plpgsql as $$
declare g generators; r rentals;
begin select * into g from generators where mg_no=new.mg_no for update;
  if g.status not in ('Available in Warehouse','Reserved') then raise exception '% is not available (status: %)', new.mg_no, g.status; end if;
  select * into r from rentals where id=new.rental_id;
  update generators set status='With Customer', location=r.site where mg_no=new.mg_no; return new; end $$;
create trigger item_ins before insert on rental_items for each row execute function trg_item_ins();

-- Return: one step. Generator is immediately Available in Warehouse. No inspection status.
create function public.trg_item_upd() returns trigger language plpgsql as $$
begin
  if new.mg_no<>old.mg_no or new.rental_id<>old.rental_id then raise exception 'Allocation cannot be changed'; end if;
  if old.returned_on is not null and new.returned_on is distinct from old.returned_on then raise exception 'Return already recorded'; end if;
  if old.returned_on is null and new.returned_on is not null then
    if new.returned_on < (select dispatch_date from rentals where id=new.rental_id) then raise exception 'Return date is before dispatch date'; end if;
    update generators set status='Available in Warehouse', location='Warehouse' where mg_no=new.mg_no; end if;
  return new; end $$;
create trigger item_upd before update on rental_items for each row execute function trg_item_upd();

-- Extension: keeps the original date, logs history, updates the expected return.
create function public.trg_ext() returns trigger language plpgsql as $$
begin select expected_return into new.old_date from rentals where id=new.rental_id;
  if new.new_date<=new.old_date then raise exception 'New date must be later than the current expected return'; end if;
  update rentals set expected_return=new.new_date where id=new.rental_id; return new; end $$;
create trigger ext_ins before insert on rental_extensions for each row execute function trg_ext();

-- Records can never be deleted (history protection). Customers are merged, not deleted.
create function public.no_delete() returns trigger language plpgsql as $$ begin raise exception 'Records cannot be deleted'; end $$;
create function public.no_trunc() returns trigger language plpgsql as $$ begin raise exception 'Records cannot be deleted'; end $$;
do $$ declare t text; begin
  foreach t in array array['generators','customers','rentals','rental_items','rental_extensions','payments','amcs','amc_contracts','amc_visits','profiles'] loop
    execute format('create trigger no_del before delete on %I for each row execute function no_delete()',t);
    execute format('create trigger no_trunc before truncate on %I for each statement execute function no_trunc()',t);
    execute format('alter table %I enable row level security',t);
    if t<>'profiles' then
      execute format('create policy "%1$s read" on %1$I for select to authenticated using (is_staff())',t);
      execute format('create policy "%1$s add" on %1$I for insert to authenticated with check (is_staff())',t);
      execute format('create policy "%1$s edit" on %1$I for update to authenticated using (is_staff()) with check (is_staff())',t);
    end if; end loop; end $$;
create policy "profiles read" on profiles for select to authenticated using (is_staff() or id=auth.uid());
create policy "profiles owner add" on profiles for insert to authenticated with check (is_owner());
create policy "profiles owner edit" on profiles for update to authenticated using (is_owner()) with check (is_owner());

-- Owner-only: merge a duplicate customer into another (moves rentals and AMCs; nothing is deleted).
create function public.merge_customers(dup uuid, keep uuid) returns void language plpgsql security definer set search_path=public as $$
begin if not is_owner() then raise exception 'Only the owner can merge customers'; end if;
  if dup=keep then raise exception 'Choose two different customers'; end if;
  update rentals set customer_id=keep where customer_id=dup; update amcs set customer_id=keep where customer_id=dup;
  update customers set merged_into=keep where id=dup; end $$;

-- Reports read from these views (they respect the same login rules).
create view public.rental_summary with (security_invoker=true) as
select r.*, c.name customer_name, c.mobile, coalesce(p.paid,0) paid, r.total_amount-coalesce(p.paid,0) balance,
  o.open_items, r.expected_return-current_date days_left,
  case when o.open_items=0 then 'Completed' when r.expected_return<current_date then 'Overdue'
       when r.expected_return<=current_date+7 then 'Due Soon' else 'Active' end status
from rentals r join customers c on c.id=r.customer_id
left join lateral (select sum(amount) paid from payments where rental_id=r.id) p on true
left join lateral (select count(*) open_items from rental_items where rental_id=r.id and returned_on is null) o on true;

create view public.amc_summary with (security_invoker=true) as
select a.*, c.name customer_name, c.mobile, k.id contract_id, k.seq contract_no, k.start_date, k.expiry_date, k.total_visits,
  v.n visits_done, greatest(k.total_visits-v.n,0) visits_left,
  case when k.expiry_date<current_date then 'Expired' when k.expiry_date<=current_date+30 then 'Renewal Due' else 'Active' end status
from amcs a join customers c on c.id=a.customer_id
join lateral (select * from amc_contracts where amc_id=a.id order by seq desc limit 1) k on true
join lateral (select count(*) n from amc_visits where contract_id=k.id) v on true;

-- Dashboard numbers in one call.
create function public.dashboard() returns json language sql stable security invoker as $$
select json_build_object(
 'total_generators',(select count(*) from generators),
 'available',(select count(*) from generators where status='Available in Warehouse'),
 'with_customers',(select count(*) from generators where status='With Customer'),
 'under_maintenance',(select count(*) from generators where status='Under Maintenance'),
 'active_rentals',(select count(*) from rental_summary where status<>'Completed'),
 'due_soon',(select count(*) from rental_summary where status='Due Soon'),
 'overdue',(select count(*) from rental_summary where status='Overdue'),
 'active_amcs',(select count(*) from amc_summary where status<>'Expired'),
 'amc_due',(select count(*) from amc_summary where status='Renewal Due'),
 'amc_expired',(select count(*) from amc_summary where status='Expired')) $$;
