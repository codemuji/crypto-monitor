-- Server-side alert evaluation support.
-- Run in the Supabase SQL Editor (Dashboard → SQL Editor → New query).
--
-- binance_pair: the Binance USDT pair resolved at creation time (e.g.
--   "BTCUSDT"). The SYMBOLUSDT guess doesn't hold for every coin; storing
--   the resolved pair lets the client engine and the cron evaluator listen
--   to the right stream. Null on rows created before this migration — both
--   evaluators fall back to resolving by symbol.
--
-- last_price: last observed price per alert. Gives the cron evaluator the
--   same crossing semantics as the client engine (lib/alert-rules.ts): the
--   first observation only records a baseline, never fires.

alter table public.alerts
  add column if not exists binance_pair text,
  add column if not exists last_price numeric;
