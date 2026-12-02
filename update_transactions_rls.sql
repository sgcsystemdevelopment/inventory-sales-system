-- ============================================================================
-- ALLOW FULL CRUD (SELECT / INSERT / UPDATE / DELETE) ON BUSINESS TABLES
-- Run this script once in Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ============================================================================

-- 1. Drop ALL existing policies on target tables (clears any restrictive or old policies)
do $$
declare
  pol record;
begin
  for pol in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('transactions', 'transaction_items', 'expenses', 'stock_items', 'restock_history')
  loop
    execute format('drop policy if exists %I on %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  end loop;
end $$;

-- 2. Ensure table-level permissions for anon and authenticated roles
grant select, insert, update, delete on table public.transactions      to anon, authenticated;
grant select, insert, update, delete on table public.transaction_items to anon, authenticated;
grant select, insert, update, delete on table public.expenses          to anon, authenticated;
grant select, insert, update, delete on table public.stock_items       to anon, authenticated;
grant select, insert, update, delete on table public.restock_history   to anon, authenticated;

-- 3. Create clean permissive policies for all operations
create policy "transactions: allow all"
  on public.transactions for all
  to anon, authenticated
  using (true)
  with check (true);

create policy "transaction_items: allow all"
  on public.transaction_items for all
  to anon, authenticated
  using (true)
  with check (true);

create policy "expenses: allow all"
  on public.expenses for all
  to anon, authenticated
  using (true)
  with check (true);

create policy "stock_items: allow all"
  on public.stock_items for all
  to anon, authenticated
  using (true)
  with check (true);

create policy "restock_history: allow all"
  on public.restock_history for all
  to anon, authenticated
  using (true)
  with check (true);

-- 4. Verify resulting policies
select tablename, policyname, cmd, permissive, roles
from pg_policies
where schemaname = 'public'
  and tablename in ('transactions', 'transaction_items', 'expenses', 'stock_items', 'restock_history')
order by tablename, policyname;
