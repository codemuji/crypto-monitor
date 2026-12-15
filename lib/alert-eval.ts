import { fetchPrices, resolveUsdtPair } from "./binance-markets";
import { shouldTrigger } from "./alert-rules";
import { createAdminClient } from "./supabase/admin";
import type { AlertDirection } from "./types";

/**
 * Server-side alert evaluation for the cron route. Applies the same crossing
 * semantics as the client engine (lib/alerts-store.ts): last_price is the
 * baseline, a null baseline only records the first observation.
 *
 * Runs at poll granularity, so crossings that happen and reverse between runs
 * are missed — the client engine covers those while a tab is open.
 */

type AlertRow = {
  id: string;
  symbol: string;
  binance_pair: string | null;
  direction: AlertDirection;
  target_price: number | string;
  last_price: number | string | null;
};

export type EvalSummary = {
  active: number;
  checked: number;
  triggered: number;
  skipped: number;
};

export async function evaluateAlerts(): Promise<EvalSummary> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from("alerts")
    .select("id, symbol, binance_pair, direction, target_price, last_price")
    .eq("active", true);
  if (error) throw new Error(`alerts query failed: ${error.message}`);

  const rows = (data ?? []) as AlertRow[];
  const summary: EvalSummary = {
    active: rows.length,
    checked: 0,
    triggered: 0,
    skipped: 0,
  };
  if (rows.length === 0) return summary;

  // Pair per alert: the stored binance_pair wins; legacy rows (pre-migration
  // data has null) resolve by symbol through the cached exchangeInfo.
  const pairById = new Map<string, string>();
  const unresolvedBySymbol = new Map<string, string[]>();
  for (const row of rows) {
    if (row.binance_pair) {
      pairById.set(row.id, row.binance_pair);
    } else {
      const ids = unresolvedBySymbol.get(row.symbol) ?? [];
      ids.push(row.id);
      unresolvedBySymbol.set(row.symbol, ids);
    }
  }

  for (const [symbol, ids] of unresolvedBySymbol) {
    const pair = await resolveUsdtPair(symbol).catch(() => null);
    if (pair) for (const id of ids) pairById.set(id, pair);
  }

  const pairs = [...new Set(pairById.values())];
  const prices = pairs.length > 0 ? await fetchPrices(pairs) : new Map();

  const now = new Date().toISOString();

  for (const row of rows) {
    const pair = pairById.get(row.id);
    const price = pair ? prices.get(pair) : undefined;
    if (price === undefined) {
      summary.skipped++;
      continue;
    }
    summary.checked++;

    const previous =
      row.last_price === null ? null : Number(row.last_price);
    const target = Number(row.target_price);

    if (shouldTrigger(previous, price, row.direction, target)) {
      const { error: updateError } = await supabase
        .from("alerts")
        .update({ active: false, triggered_at: now, last_price: price })
        .eq("id", row.id);
      if (updateError) {
        console.error(`[alerts-eval] trigger update failed for ${row.id}:`, updateError.message);
      } else {
        summary.triggered++;
      }
      continue;
    }

    // Self-heal legacy rows: persist the resolved pair alongside the baseline.
    const update: Record<string, unknown> = { last_price: price };
    if (!row.binance_pair && pair) update.binance_pair = pair;
    const { error: updateError } = await supabase
      .from("alerts")
      .update(update)
      .eq("id", row.id);
    if (updateError) {
      console.error(`[alerts-eval] baseline update failed for ${row.id}:`, updateError.message);
    }
  }

  return summary;
}
