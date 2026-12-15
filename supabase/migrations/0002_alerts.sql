-- Price alerts for crypto-monitor.
-- Run in the Supabase SQL Editor (Dashboard → SQL Editor → New query).
-- Same security pattern as the watchlist: owner-only RLS + explicit grant,
-- since new public tables are not exposed to the Data API automatically.

create table if not exists public.alerts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  coin_id      text not null,
  symbol       text not null,
  direction    text not null check (direction in ('above', 'below')),
  target_price numeric not null check (target_price > 0),
  active       boolean not null default true,
  triggered_at timestamptz,
  created_at   timestamptz not null default now()
);

-- The engine only ever looks up active alerts per user.
create index if not exists alerts_user_active_idx
  on public.alerts (user_id)
  where active;

alter table public.alerts enable row level security;

create policy "Users manage their own alerts"
  on public.alerts
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete
  on public.alerts
  to authenticated;
