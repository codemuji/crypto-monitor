-- Watchlist persistence for crypto-monitor.
-- Run in the Supabase SQL Editor (Dashboard → SQL Editor → New query).
--
-- Notes:
--  * New tables are not exposed to the Data API automatically (Supabase
--    change from 2026), so the GRANT below is required in addition to RLS.
--  * RLS restricts rows; GRANT controls whether the table is reachable at all.

create table if not exists public.watchlist_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  coin_id    text not null,
  symbol     text not null,
  sort_order int  not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, coin_id)
);

-- Every query filters by user_id, so index it.
create index if not exists watchlist_items_user_id_idx
  on public.watchlist_items (user_id);

alter table public.watchlist_items enable row level security;

-- One policy for all commands: rows are only visible and writable by their
-- owner. USING covers read/update/delete, WITH CHECK covers insert/update.
-- (select auth.uid()) is evaluated once per statement, not per row.
create policy "Users manage their own watchlist"
  on public.watchlist_items
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete
  on public.watchlist_items
  to authenticated;
