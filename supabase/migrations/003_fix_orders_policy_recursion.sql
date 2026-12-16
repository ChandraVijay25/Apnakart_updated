-- Fixes "infinite recursion detected in policy for relation orders".
-- orders and order_items policies referenced each other; security-definer helpers break the loop.
create or replace function public.is_order_owner(oid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.orders where id = oid and customer_id = auth.uid());
$$;
create or replace function public.is_order_seller(oid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.order_items where order_id = oid and seller_id = auth.uid());
$$;

drop policy if exists "orders owner seller admin read" on public.orders;
create policy "orders owner seller admin read" on public.orders for select
  using (customer_id = auth.uid() or public.is_admin() or public.is_order_seller(id));

drop policy if exists "order items related access" on public.order_items;
create policy "order items related access" on public.order_items for select
  using (public.is_admin() or seller_id = auth.uid() or public.is_order_owner(order_id));

drop policy if exists "customer adds items to own order" on public.order_items;
create policy "customer adds items to own order" on public.order_items for insert
  with check (public.is_order_owner(order_id));

drop policy if exists "payment owner/admin read" on public.payments;
create policy "payment owner/admin read" on public.payments for select
  using (public.is_admin() or public.is_order_owner(order_id));
