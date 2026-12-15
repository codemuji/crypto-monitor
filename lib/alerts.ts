import { resolveUsdtPair } from "./binance-markets";
import { createClient } from "@/lib/supabase/server";
import type { Alert, AlertDirection, Result } from "./types";

type Row = {
  id: string;
  coin_id: string;
  symbol: string;
  binance_pair: string | null;
  direction: AlertDirection;
  target_price: number | string;
  active: boolean;
  triggered_at: string | null;
  created_at: string;
};

const COLUMNS =
  "id, coin_id, symbol, binance_pair, direction, target_price, active, triggered_at, created_at";

function toAlert(row: Row): Alert {
  return {
    id: row.id,
    coinId: row.coin_id,
    symbol: row.symbol,
    binancePair: row.binance_pair,
    direction: row.direction,
    targetPrice: Number(row.target_price),
    active: row.active,
    triggeredAt: row.triggered_at,
    createdAt: row.created_at,
  };
}

async function getSession() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: data?.claims.sub ?? null };
}

export async function listAlerts(): Promise<Result<Alert[]>> {
  const { supabase, userId } = await getSession();
  if (!userId) return { ok: false, status: 401, error: "Not signed in" };

  const { data, error } = await supabase
    .from("alerts")
    .select(COLUMNS)
    .order("created_at");

  if (error) return { ok: false, status: 500, error: error.message };
  return { ok: true, data: ((data ?? []) as Row[]).map(toAlert) };
}

export async function createAlert(input: {
  coinId: string;
  symbol: string;
  direction: AlertDirection;
  targetPrice: number;
}): Promise<Result<Alert>> {
  const { supabase, userId } = await getSession();
  if (!userId) return { ok: false, status: 401, error: "Not signed in" };

  // Fail loudly when the coin has no Binance USDT market: the tick feed and
  // the cron evaluator both key off this pair, so an unresolvable symbol
  // would produce an alert that can never fire.
  let pair: string | null;
  try {
    pair = await resolveUsdtPair(input.symbol);
  } catch {
    return { ok: false, status: 502, error: "Could not reach Binance markets" };
  }
  if (!pair) {
    return {
      ok: false,
      status: 400,
      error: `No Binance USDT market for ${input.symbol}`,
    };
  }

  const { data, error } = await supabase
    .from("alerts")
    .insert({
      user_id: userId,
      coin_id: input.coinId,
      symbol: input.symbol,
      binance_pair: pair,
      direction: input.direction,
      target_price: input.targetPrice,
    })
    .select(COLUMNS)
    .single();

  if (error) return { ok: false, status: 500, error: error.message };
  return { ok: true, data: toAlert(data as Row) };
}

export async function setAlertActive(
  id: string,
  active: boolean,
): Promise<Result<null>> {
  const { supabase, userId } = await getSession();
  if (!userId) return { ok: false, status: 401, error: "Not signed in" };

  // Re-arming resets the price baseline so the next observation can't be
  // mistaken for a crossing against a stale last_price.
  const update = active
    ? { active, triggered_at: null, last_price: null }
    : { active };
  const { error } = await supabase.from("alerts").update(update).eq("id", id);

  if (error) return { ok: false, status: 500, error: error.message };
  return { ok: true, data: null };
}

export async function deleteAlert(id: string): Promise<Result<null>> {
  const { supabase, userId } = await getSession();
  if (!userId) return { ok: false, status: 401, error: "Not signed in" };

  const { error } = await supabase.from("alerts").delete().eq("id", id);

  if (error) return { ok: false, status: 500, error: error.message };
  return { ok: true, data: null };
}
