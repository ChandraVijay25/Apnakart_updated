-- ApnaKart Supabase schema. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null default '', email text unique not null,
 phone text, role text not null default 'customer' check (role in ('customer','seller','admin')),
 account_status text not null default 'active' check (account_status in ('active','inactive','suspended')),
 created_at timestamptz not null default now()
);
-- Public signup can create only customer/seller roles. Admin must be assigned manually by trusted SQL.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare requested_role text;
begin
 requested_role := coalesce(new.raw_user_meta_data->>'role','customer');
 if requested_role not in ('customer','seller') then requested_role := 'customer'; end if;
 insert into public.profiles(id,full_name,email,phone,role) values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),new.email,new.raw_user_meta_data->>'phone',requested_role);
 return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
create table if not exists public.customers(id uuid primary key references public.profiles(id) on delete cascade,full_name text not null,email text not null,phone text,created_at timestamptz default now());
create table if not exists public.sellers(id uuid primary key references public.profiles(id) on delete cascade,full_name text not null,business_name text not null,business_address text not null,email text not null,phone text,approval_status text not null default 'pending' check(approval_status in ('pending','approved','rejected','suspended')),created_at timestamptz default now());
create or replace function public.create_role_record() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.role='customer' then insert into public.customers(id,full_name,email,phone) values(new.id,new.full_name,new.email,new.phone) on conflict(id) do nothing;
 elsif new.role='seller' then insert into public.sellers(id,full_name,business_name,business_address,email,phone,approval_status) values(new.id,new.full_name,coalesce((select raw_user_meta_data->>'business_name' from auth.users where id=new.id),''),coalesce((select raw_user_meta_data->>'business_address' from auth.users where id=new.id),''),new.email,new.phone,'pending') on conflict(id) do nothing;
 end if; return new;
end; $$;
drop trigger if exists on_profile_created on public.profiles;
create trigger on_profile_created after insert on public.profiles for each row execute procedure public.create_role_record();
create table if not exists public.products(id uuid primary key default gen_random_uuid(),seller_id uuid not null references public.sellers(id),name text not null,description text,price numeric(12,2) not null check(price>=0),stock integer not null default 0 check(stock>=0),image_url text,status text not null default 'pending' check(status in ('pending','approved','rejected','inactive')),created_at timestamptz default now());
create table if not exists public.addresses(id uuid primary key default gen_random_uuid(),customer_id uuid not null references public.customers(id) on delete cascade,name text not null,phone text not null,line1 text not null,line2 text,pincode text not null,city text not null,state text not null,is_default boolean default false,created_at timestamptz default now());
create table if not exists public.orders(id uuid primary key default gen_random_uuid(),customer_id uuid not null references public.customers(id),status text not null default 'pending',total_amount numeric(12,2) not null default 0,payment_status text not null default 'pending',created_at timestamptz default now());
create table if not exists public.order_items(id uuid primary key default gen_random_uuid(),order_id uuid not null references public.orders(id) on delete cascade,product_id uuid references public.products(id),seller_id uuid references public.sellers(id),product_name text not null,quantity integer not null check(quantity>0),unit_price numeric(12,2) not null);
create table if not exists public.payments(id uuid primary key default gen_random_uuid(),order_id uuid not null references public.orders(id),amount numeric(12,2) not null,status text not null default 'pending',provider_reference text,created_at timestamptz default now());
create table if not exists public.wishlists(id uuid primary key default gen_random_uuid(),customer_id uuid not null references public.customers(id) on delete cascade,product_id uuid not null references public.products(id) on delete cascade,created_at timestamptz default now(),unique(customer_id,product_id));
create table if not exists public.returns(id uuid primary key default gen_random_uuid(),order_id uuid not null references public.orders(id),customer_id uuid not null references public.customers(id),reason text,status text not null default 'requested',created_at timestamptz default now());
create table if not exists public.inventory(id uuid primary key default gen_random_uuid(),product_id uuid not null unique references public.products(id) on delete cascade,quantity integer not null default 0,updated_at timestamptz default now());
-- RLS helper: admin role can only originate from trusted profile provisioning.
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='admin' and account_status='active'); $$;
alter table public.profiles enable row level security; alter table public.customers enable row level security; alter table public.sellers enable row level security; alter table public.products enable row level security; alter table public.addresses enable row level security; alter table public.orders enable row level security; alter table public.order_items enable row level security; alter table public.payments enable row level security; alter table public.wishlists enable row level security; alter table public.returns enable row level security; alter table public.inventory enable row level security;
create policy "profiles self or admin read" on public.profiles for select using(id=auth.uid() or public.is_admin());
create policy "profiles self update" on public.profiles for update using(id=auth.uid() and role<>'admin') with check(id=auth.uid() and role<>'admin');
create policy "customers self read" on public.customers for select using(id=auth.uid() or public.is_admin());
create policy "customers self insert" on public.customers for insert with check(id=auth.uid());
create policy "customers self update" on public.customers for update using(id=auth.uid() or public.is_admin()) with check(id=auth.uid() or public.is_admin());
create policy "sellers self or admin read" on public.sellers for select using(id=auth.uid() or public.is_admin());
create policy "seller self insert pending" on public.sellers for insert with check(id=auth.uid() and approval_status='pending');
create policy "admin seller management" on public.sellers for update using(public.is_admin()) with check(public.is_admin());
create policy "approved products visible" on public.products for select using(status='approved' or seller_id=auth.uid() or public.is_admin());
create policy "approved seller creates products" on public.products for insert with check(seller_id=auth.uid() and exists(select 1 from public.sellers s where s.id=auth.uid() and s.approval_status='approved'));
create policy "seller manages own products" on public.products for update using(seller_id=auth.uid() and exists(select 1 from public.sellers s where s.id=auth.uid() and s.approval_status='approved') or public.is_admin()) with check(seller_id=auth.uid() or public.is_admin());
create policy "seller or admin deletes products" on public.products for delete using(seller_id=auth.uid() or public.is_admin());
create policy "address owner" on public.addresses for all using(customer_id=auth.uid() or public.is_admin()) with check(customer_id=auth.uid() or public.is_admin());
create policy "orders owner seller admin read" on public.orders for select using(customer_id=auth.uid() or public.is_admin() or exists(select 1 from public.order_items oi where oi.order_id=id and oi.seller_id=auth.uid()));
create policy "customer creates own order" on public.orders for insert with check(customer_id=auth.uid());
create policy "admin updates orders" on public.orders for update using(public.is_admin()) with check(public.is_admin());
create policy "order items related access" on public.order_items for select using(public.is_admin() or exists(select 1 from public.orders o where o.id=order_id and o.customer_id=auth.uid()) or seller_id=auth.uid());
create policy "customer adds own wishlist" on public.wishlists for all using(customer_id=auth.uid() or public.is_admin()) with check(customer_id=auth.uid() or public.is_admin());
create policy "payment owner/admin read" on public.payments for select using(public.is_admin() or exists(select 1 from public.orders o where o.id=order_id and o.customer_id=auth.uid()));
create policy "return owner/admin" on public.returns for all using(customer_id=auth.uid() or public.is_admin()) with check(customer_id=auth.uid() or public.is_admin());
create policy "inventory seller/admin read" on public.inventory for select using(public.is_admin() or exists(select 1 from public.products p where p.id=product_id and p.seller_id=auth.uid()));
create policy "inventory seller/admin update" on public.inventory for all using(public.is_admin() or exists(select 1 from public.products p join public.sellers s on s.id=p.seller_id where p.id=product_id and p.seller_id=auth.uid() and s.approval_status='approved')) with check(public.is_admin() or exists(select 1 from public.products p join public.sellers s on s.id=p.seller_id where p.id=product_id and p.seller_id=auth.uid() and s.approval_status='approved'));
-- After creating the first admin via normal Auth signup, run this once as project owner:
-- update public.profiles set role='admin' where email='YOUR_ADMIN_EMAIL';

create or replace function public.prevent_role_change() returns trigger language plpgsql as $$ begin if auth.uid() is not null and new.role <> old.role then raise exception 'Role changes are restricted to platform administrators'; end if; return new; end; $$;
drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role before update on public.profiles for each row execute procedure public.prevent_role_change();
