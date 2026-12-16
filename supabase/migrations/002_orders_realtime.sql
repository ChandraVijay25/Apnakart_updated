-- Run in Supabase SQL Editor (after 001). Lets customers save order items and enables live order updates.
create policy "customer adds items to own order" on public.order_items for insert
  with check (exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()));

-- Realtime for the "My orders" list (RLS still applies, so users only receive their own rows)
alter publication supabase_realtime add table public.orders;
